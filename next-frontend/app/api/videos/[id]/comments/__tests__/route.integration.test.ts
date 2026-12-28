import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { Comment, CommentPage } from "@/lib/api/contracts";
import {
  buildComment,
  FIXTURE_COMMENT_AUTHOR,
  MISSING_COMMENT_ID,
  OTHER_ROOT_WITH_REPLIES_ID,
  ROOTS_PAGE_2_CURSOR,
} from "@/mocks/factories/comments";
import { RATE_LIMIT_COMMENT_BODY } from "@/mocks/handlers/comments";
import { MISSING_VIDEO_ID, PROCESSING_VIDEO_ID } from "@/mocks/handlers/videos";
import { server } from "@/mocks/server";

// Shared cookie store for the session mock — same pattern as session.test.ts.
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

type RouteContext = { params: Promise<{ id: string }> };
type Handler = (request: Request, context: RouteContext) => Promise<Response>;
let GET: Handler;
let POST: Handler;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ GET, POST } = await import("@/app/api/videos/[id]/comments/route"));
});

const { setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

const VIDEO_ID = "abcDEF12345";

function list(id: string, search = "") {
  const request = new Request(`http://localhost/api/videos/${id}/comments${search}`);
  return GET(request, { params: Promise.resolve({ id }) });
}

function post(id: string, body: unknown) {
  const request = new Request(`http://localhost/api/videos/${id}/comments`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return POST(request, { params: Promise.resolve({ id }) });
}

async function login() {
  await setSession({
    accessToken: "viewer-at",
    refreshToken: "viewer-rt",
    userId: "u1",
    email: "owner@example.com",
    channelSlug: FIXTURE_COMMENT_AUTHOR.nickname,
  });
}

beforeEach(() => {
  cookieMap.clear();
});

describe("GET /api/videos/[id]/comments", () => {
  it("returns the first page of roots anonymously, without a bearer", async () => {
    let authorization: string | null = "unset";
    server.use(
      http.get(`${env.API_URL}/videos/:id/comments`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return undefined; // fall through to the shared fixture handler
      })
    );

    const res = await list(VIDEO_ID);

    expect(res.status).toBe(200);
    const page = (await res.json()) as CommentPage;
    expect(page.items).toHaveLength(6);
    expect(page.next_cursor).toBe(ROOTS_PAGE_2_CURSOR);
    expect(authorization).toBeNull();
  });

  it("forwards cursor and limit as received", async () => {
    let search = "";
    server.use(
      http.get(`${env.API_URL}/videos/:id/comments`, ({ request }) => {
        search = new URL(request.url).search;
        return undefined;
      })
    );

    const res = await list(VIDEO_ID, `?cursor=${ROOTS_PAGE_2_CURSOR}&limit=20`);

    expect(res.status).toBe(200);
    const page = (await res.json()) as CommentPage;
    expect(page.items).toHaveLength(3);
    expect(page.next_cursor).toBeNull();
    const forwarded = new URLSearchParams(search);
    expect(forwarded.get("cursor")).toBe(ROOTS_PAGE_2_CURSOR);
    expect(forwarded.get("limit")).toBe("20");
  });

  it("sends the bearer when logged in so my_reaction comes filled", async () => {
    await login();
    let authorization: string | null = null;
    server.use(
      http.get(`${env.API_URL}/videos/:id/comments`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return HttpResponse.json<CommentPage>({
          items: [buildComment({ my_reaction: "like" })],
          next_cursor: null,
        });
      })
    );

    const res = await list(VIDEO_ID);

    expect(authorization).toBe("Bearer viewer-at");
    const page = (await res.json()) as CommentPage;
    expect(page.items[0].my_reaction).toBe("like");
  });

  it("passes 400 VALIDATION_ERROR for a malformed cursor through", async () => {
    const res = await list(VIDEO_ID, "?cursor=tampered");

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
  });

  it("passes 404 VIDEO_NOT_FOUND through", async () => {
    const res = await list(MISSING_VIDEO_ID);

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "VIDEO_NOT_FOUND" });
  });
});

describe("POST /api/videos/[id]/comments", () => {
  it("creates a root comment and answers 201 with the CommentDto", async () => {
    await login();

    const res = await post(VIDEO_ID, { body: "First!" });

    expect(res.status).toBe(201);
    const comment = (await res.json()) as Comment;
    expect(comment).toMatchObject({
      body: "First!",
      parent_id: null,
      author: FIXTURE_COMMENT_AUTHOR,
      deleted: false,
    });
  });

  it("forwards parent_id for a reply and only the DTO fields", async () => {
    await login();
    let sentBody: unknown;
    server.use(
      http.post(`${env.API_URL}/videos/:id/comments`, async ({ request }) => {
        sentBody = await request.clone().json();
        return undefined;
      })
    );

    const res = await post(VIDEO_ID, {
      body: "Agreed",
      parent_id: OTHER_ROOT_WITH_REPLIES_ID,
      extra: "dropped",
    });

    expect(res.status).toBe(201);
    expect(sentBody).toEqual({ body: "Agreed", parent_id: OTHER_ROOT_WITH_REPLIES_ID });
    expect(((await res.json()) as Comment).parent_id).toBe(OTHER_ROOT_WITH_REPLIES_ID);
  });

  it("returns 401 UNAUTHORIZED without a session and never calls upstream", async () => {
    let upstreamCalls = 0;
    server.use(
      http.post(`${env.API_URL}/videos/:id/comments`, () => {
        upstreamCalls++;
        return undefined;
      })
    );

    const res = await post(VIDEO_ID, { body: "Hello" });

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
    expect(upstreamCalls).toBe(0);
  });

  it.each([
    ["a missing body", {}],
    ["a non-string body", { body: 42 }],
    ["a non-string parent_id", { body: "Hi", parent_id: 7 }],
    ["malformed JSON", "{not json"],
  ])("answers 400 VALIDATION_ERROR locally for %s", async (_label, body) => {
    await login();
    let upstreamCalls = 0;
    server.use(
      http.post(`${env.API_URL}/videos/:id/comments`, () => {
        upstreamCalls++;
        return undefined;
      })
    );

    const res = await post(VIDEO_ID, body);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
    expect(upstreamCalls).toBe(0);
  });

  it("passes an upstream 400 VALIDATION_ERROR (empty after trim) through", async () => {
    await login();

    const res = await post(VIDEO_ID, { body: "   " });

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
  });

  it("passes 404 VIDEO_NOT_FOUND through", async () => {
    await login();

    const res = await post(MISSING_VIDEO_ID, { body: "Hello" });

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "VIDEO_NOT_FOUND" });
  });

  it("passes 404 COMMENT_NOT_FOUND for a missing parent through", async () => {
    await login();

    const res = await post(VIDEO_ID, { body: "Hello", parent_id: MISSING_COMMENT_ID });

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "COMMENT_NOT_FOUND" });
  });

  it("passes 409 VIDEO_NOT_READY through", async () => {
    await login();

    const res = await post(PROCESSING_VIDEO_ID, { body: "Hello" });

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ statusCode: 409, error: "VIDEO_NOT_READY" });
  });

  it("passes the 429 throttler status and body through", async () => {
    await login();

    const res = await post(VIDEO_ID, { body: RATE_LIMIT_COMMENT_BODY });

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      statusCode: 429,
      message: "ThrottlerException: Too Many Requests",
    });
  });
});
