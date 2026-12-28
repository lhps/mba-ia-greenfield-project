import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { CommentPage, ReactionState } from "@/lib/api/contracts";
import { errorEnvelope, unauthorizedEnvelope } from "@/mocks/factories/errors";
import { server } from "@/mocks/server";

// Shared cookie store for the session mock — same pattern as refresh.integration.test.ts.
const cookieMap = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    get: (name: string) =>
      cookieMap.has(name) ? { name, value: cookieMap.get(name)! } : undefined,
    set: (name: string, value: string) => {
      cookieMap.set(name, value);
    },
    delete: (name: string) => {
      cookieMap.delete(name);
    },
  }),
}));

// openapi-fetch binds `globalThis.fetch` when the client is created, so `upstream` (and the
// helper that uses it) must load after MSW's `server.listen` patched fetch in setupFiles.
let forwardAuthed: typeof import("@/lib/api/forward-authed").forwardAuthed;
let forwardOptionalAuth: typeof import("@/lib/api/forward-authed").forwardOptionalAuth;
let upstream: typeof import("@/lib/api/upstream").upstream;

beforeAll(async () => {
  ({ forwardAuthed, forwardOptionalAuth } = await import("@/lib/api/forward-authed"));
  ({ upstream } = await import("@/lib/api/upstream"));
});

const { getSession, setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

const VIDEO_ID = "abcdefghijk";
const REACTION_URL = `${env.API_URL}/videos/${VIDEO_ID}/reaction`;
const COMMENTS_URL = `${env.API_URL}/videos/${VIDEO_ID}/comments`;
const COMMENT_URL = `${env.API_URL}/comments/00000000-0000-4000-8000-000000000001`;
const REFRESH_URL = `${env.API_URL}/auth/refresh`;

const SEED_SESSION = {
  accessToken: "old-access-token",
  refreshToken: "old-refresh-token",
  userId: "user-1",
  email: "alice@example.com",
  channelSlug: "alice",
};

const likeVideo = () =>
  forwardAuthed((headers) =>
    upstream.PUT("/videos/{id}/reaction", {
      params: { path: { id: VIDEO_ID } },
      body: { value: "like" },
      headers,
    })
  );

const listComments = () =>
  forwardOptionalAuth((headers) =>
    upstream.GET("/videos/{id}/comments", {
      params: { path: { id: VIDEO_ID } },
      headers,
    })
  );

const EMPTY_PAGE: CommentPage = { items: [], next_cursor: null };

beforeEach(() => {
  cookieMap.clear();
});

describe("forwardAuthed", () => {
  it("answers 401 UNAUTHORIZED without calling the upstream when there is no session", async () => {
    let upstreamCalls = 0;
    server.use(
      http.put(REACTION_URL, () => {
        upstreamCalls++;
        return HttpResponse.json<ReactionState>({ like_count: 1, my_reaction: "like" });
      })
    );

    const res = await likeVideo();

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
    expect(upstreamCalls).toBe(0);
  });

  it("sends the session bearer and passes the upstream body and status through", async () => {
    await setSession(SEED_SESSION);
    let authorization: string | null = null;
    server.use(
      http.put(REACTION_URL, ({ request }) => {
        authorization = request.headers.get("authorization");
        return HttpResponse.json<ReactionState>({ like_count: 321, my_reaction: "like" });
      })
    );

    const res = await likeVideo();

    expect(authorization).toBe("Bearer old-access-token");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ like_count: 321, my_reaction: "like" });
  });

  it("refreshes once on an upstream 401, stores the new pair and replays once with the new token", async () => {
    await setSession(SEED_SESSION);
    const seenTokens: (string | null)[] = [];
    let refreshCalls = 0;
    server.use(
      http.put(REACTION_URL, ({ request }) => {
        const authorization = request.headers.get("authorization");
        seenTokens.push(authorization);
        return authorization === "Bearer refreshed-at"
          ? HttpResponse.json<ReactionState>({ like_count: 5, my_reaction: "like" })
          : HttpResponse.json(unauthorizedEnvelope(), { status: 401 });
      }),
      http.post(REFRESH_URL, () => {
        refreshCalls++;
        return HttpResponse.json({ access_token: "refreshed-at", refresh_token: "refreshed-rt" });
      })
    );

    const res = await likeVideo();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ like_count: 5, my_reaction: "like" });
    expect(refreshCalls).toBe(1);
    expect(seenTokens).toEqual(["Bearer old-access-token", "Bearer refreshed-at"]);
    const session = await getSession();
    expect(session.accessToken).toBe("refreshed-at");
    expect(session.refreshToken).toBe("refreshed-rt");
  });

  it("answers 401 UNAUTHORIZED and drops the session when the refresh fails", async () => {
    await setSession(SEED_SESSION);
    server.use(
      http.put(REACTION_URL, () =>
        HttpResponse.json(unauthorizedEnvelope(), { status: 401 })
      ),
      http.post(REFRESH_URL, () => new HttpResponse(null, { status: 401 }))
    );

    const res = await likeVideo();

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
    expect((await getSession()).isLoggedIn).toBeFalsy();
  });

  it("passes a domain error through with the upstream status and envelope", async () => {
    await setSession(SEED_SESSION);
    const envelope = errorEnvelope(409, "VIDEO_NOT_READY", "Video is not ready");
    server.use(http.put(REACTION_URL, () => HttpResponse.json(envelope, { status: 409 })));

    const res = await likeVideo();

    expect(res.status).toBe(409);
    expect(await res.json()).toEqual(envelope);
  });

  it("passes a throttler 429 body through even without a domain error code", async () => {
    await setSession(SEED_SESSION);
    const throttled = { statusCode: 429, message: "ThrottlerException: Too Many Requests" };
    server.use(http.post(COMMENTS_URL, () => HttpResponse.json(throttled, { status: 429 })));

    const res = await forwardAuthed((headers) =>
      upstream.POST("/videos/{id}/comments", {
        params: { path: { id: VIDEO_ID } },
        body: { body: "hello" },
        headers,
      })
    );

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual(throttled);
  });

  it("keeps a 204 upstream answer bodiless", async () => {
    await setSession(SEED_SESSION);
    server.use(http.delete(COMMENT_URL, () => new HttpResponse(null, { status: 204 })));

    const res = await forwardAuthed((headers) =>
      upstream.DELETE("/comments/{id}", {
        params: { path: { id: "00000000-0000-4000-8000-000000000001" } },
        headers,
      })
    );

    expect(res.status).toBe(204);
    expect(await res.text()).toBe("");
  });
});

describe("forwardOptionalAuth", () => {
  it("reads anonymously, without a bearer and without a local 401, when there is no session", async () => {
    let authorization: string | null = "unset";
    server.use(
      http.get(COMMENTS_URL, ({ request }) => {
        authorization = request.headers.get("authorization");
        return HttpResponse.json(EMPTY_PAGE);
      })
    );

    const res = await listComments();

    expect(authorization).toBeNull();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(EMPTY_PAGE);
  });

  it("sends the bearer when logged in", async () => {
    await setSession(SEED_SESSION);
    let authorization: string | null = null;
    server.use(
      http.get(COMMENTS_URL, ({ request }) => {
        authorization = request.headers.get("authorization");
        return HttpResponse.json(EMPTY_PAGE);
      })
    );

    const res = await listComments();

    expect(authorization).toBe("Bearer old-access-token");
    expect(res.status).toBe(200);
  });

  it("replays the read anonymously when the refresh fails", async () => {
    await setSession(SEED_SESSION);
    const seen: (string | null)[] = [];
    server.use(
      http.get(COMMENTS_URL, ({ request }) => {
        const authorization = request.headers.get("authorization");
        seen.push(authorization);
        return authorization
          ? HttpResponse.json(unauthorizedEnvelope(), { status: 401 })
          : HttpResponse.json(EMPTY_PAGE);
      }),
      http.post(REFRESH_URL, () => new HttpResponse(null, { status: 401 }))
    );

    const res = await listComments();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(EMPTY_PAGE);
    expect(seen.at(-1)).toBeNull();
  });

  it("passes a domain error through with the upstream status and envelope", async () => {
    const envelope = errorEnvelope(404, "VIDEO_NOT_FOUND", "Video not found");
    server.use(http.get(COMMENTS_URL, () => HttpResponse.json(envelope, { status: 404 })));

    const res = await listComments();

    expect(res.status).toBe(404);
    expect(await res.json()).toEqual(envelope);
  });
});
