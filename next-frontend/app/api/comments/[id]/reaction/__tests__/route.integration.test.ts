import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { ReactionState } from "@/lib/api/contracts";
import {
  fixtureComments,
  MISSING_COMMENT_ID,
  OTHER_ROOT_WITH_REPLIES_ID,
  OWN_ROOT_WITH_REPLY_ID,
} from "@/mocks/factories/comments";
import { errorEnvelope, validationEnvelope } from "@/mocks/factories/errors";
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
let PUT: Handler;
let DELETE: Handler;
let deleteComment: Handler;

// openapi-fetch binds fetch at client creation — load the routes after MSW patched it.
beforeAll(async () => {
  ({ PUT, DELETE } = await import("@/app/api/comments/[id]/reaction/route"));
  ({ DELETE: deleteComment } = await import("@/app/api/comments/[id]/route"));
});

const { setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

const COMMENT_ID = OTHER_ROOT_WITH_REPLIES_ID;

function put(id: string, body: unknown) {
  const request = new Request(`http://localhost/api/comments/${id}/reaction`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return PUT(request, { params: Promise.resolve({ id }) });
}

function del(id: string) {
  const request = new Request(`http://localhost/api/comments/${id}/reaction`, {
    method: "DELETE",
  });
  return DELETE(request, { params: Promise.resolve({ id }) });
}

// Deletes an own root that has a reply, leaving a placeholder in the fixture state.
async function makePlaceholder(id: string) {
  const request = new Request(`http://localhost/api/comments/${id}`, { method: "DELETE" });
  const res = await deleteComment(request, { params: Promise.resolve({ id }) });
  expect(res.status).toBe(204);
}

async function login() {
  await setSession({
    accessToken: "viewer-at",
    refreshToken: "viewer-rt",
    userId: "u2",
    email: "viewer@example.com",
    channelSlug: "viewer",
  });
}

const videoNotReady = () =>
  HttpResponse.json(errorEnvelope(409, "VIDEO_NOT_READY", "Video is not ready"), {
    status: 409,
  });

beforeEach(() => {
  cookieMap.clear();
});

describe("PUT /api/comments/[id]/reaction", () => {
  it("forwards the reaction with the bearer and passes the ReactionState through", async () => {
    await login();
    let authorization: string | null = null;
    let sentBody: unknown;
    server.use(
      http.put(`${env.API_URL}/comments/:id/reaction`, async ({ request }) => {
        authorization = request.headers.get("authorization");
        sentBody = await request.clone().json(); // clone: the fixture handler reads it again
        return undefined; // fall through to the shared fixture handler
      })
    );

    const res = await put(COMMENT_ID, { value: "dislike", extra: "dropped" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      like_count: fixtureComments.get(COMMENT_ID)!.like_count,
      my_reaction: "dislike",
    });
    expect(authorization).toBe("Bearer viewer-at");
    expect(sentBody).toEqual({ value: "dislike" });
  });

  it("returns 401 UNAUTHORIZED without a session and never calls upstream", async () => {
    let upstreamCalls = 0;
    server.use(
      http.put(`${env.API_URL}/comments/:id/reaction`, () => {
        upstreamCalls++;
        return HttpResponse.json<ReactionState>({ like_count: 1, my_reaction: "like" });
      })
    );

    const res = await put(COMMENT_ID, { value: "like" });

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
    expect(upstreamCalls).toBe(0);
  });

  it.each([
    ["an unknown value", { value: "love" }],
    ["a missing value", {}],
    ["a malformed JSON body", "{not json"],
  ])("answers 400 VALIDATION_ERROR locally for %s", async (_label, body) => {
    await login();
    let upstreamCalls = 0;
    server.use(
      http.put(`${env.API_URL}/comments/:id/reaction`, () => {
        upstreamCalls++;
        return HttpResponse.json<ReactionState>({ like_count: 1, my_reaction: "like" });
      })
    );

    const res = await put(COMMENT_ID, body);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
    expect(upstreamCalls).toBe(0);
  });

  it("passes an upstream 400 VALIDATION_ERROR through", async () => {
    await login();
    server.use(
      http.put(`${env.API_URL}/comments/:id/reaction`, () =>
        HttpResponse.json(validationEnvelope("id must be a UUID"), { status: 400 })
      )
    );

    const res = await put("not-a-uuid", { value: "like" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(validationEnvelope("id must be a UUID"));
  });

  it("passes 404 COMMENT_NOT_FOUND through for a missing comment", async () => {
    await login();

    const res = await put(MISSING_COMMENT_ID, { value: "like" });

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "COMMENT_NOT_FOUND" });
  });

  it("passes 404 COMMENT_NOT_FOUND through for a deleted comment placeholder", async () => {
    await login();
    await makePlaceholder(OWN_ROOT_WITH_REPLY_ID);

    const res = await put(OWN_ROOT_WITH_REPLY_ID, { value: "like" });

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "COMMENT_NOT_FOUND" });
  });

  it("passes 409 VIDEO_NOT_READY through", async () => {
    await login();
    server.use(http.put(`${env.API_URL}/comments/:id/reaction`, videoNotReady));

    const res = await put(COMMENT_ID, { value: "like" });

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ statusCode: 409, error: "VIDEO_NOT_READY" });
  });
});

describe("DELETE /api/comments/[id]/reaction", () => {
  it("clears the reaction with the bearer and passes the ReactionState through", async () => {
    await login();
    let authorization: string | null = null;
    server.use(
      http.delete(`${env.API_URL}/comments/:id/reaction`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return undefined; // fall through to the shared fixture handler
      })
    );

    const res = await del(COMMENT_ID);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      like_count: fixtureComments.get(COMMENT_ID)!.like_count,
      my_reaction: null,
    });
    expect(authorization).toBe("Bearer viewer-at");
  });

  it("returns 401 UNAUTHORIZED without a session", async () => {
    const res = await del(COMMENT_ID);

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
  });

  it("passes 404 COMMENT_NOT_FOUND through for a deleted comment placeholder", async () => {
    await login();
    await makePlaceholder(OWN_ROOT_WITH_REPLY_ID);

    const res = await del(OWN_ROOT_WITH_REPLY_ID);

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "COMMENT_NOT_FOUND" });
  });

  it("passes 409 VIDEO_NOT_READY through", async () => {
    await login();
    server.use(http.delete(`${env.API_URL}/comments/:id/reaction`, videoNotReady));

    const res = await del(COMMENT_ID);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ statusCode: 409, error: "VIDEO_NOT_READY" });
  });
});
