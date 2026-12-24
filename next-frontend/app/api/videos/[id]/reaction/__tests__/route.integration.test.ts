import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { ReactionState } from "@/lib/api/contracts";
import { validationEnvelope } from "@/mocks/factories/errors";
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
let PUT: Handler;
let DELETE: Handler;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ PUT, DELETE } = await import("@/app/api/videos/[id]/reaction/route"));
});

const { setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

const VIDEO_ID = "abcDEF12345";

function put(id: string, body: unknown) {
  const request = new Request(`http://localhost/api/videos/${id}/reaction`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
  return PUT(request, { params: Promise.resolve({ id }) });
}

function del(id: string) {
  const request = new Request(`http://localhost/api/videos/${id}/reaction`, { method: "DELETE" });
  return DELETE(request, { params: Promise.resolve({ id }) });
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

beforeEach(() => {
  cookieMap.clear();
});

describe("PUT /api/videos/[id]/reaction", () => {
  it("forwards the reaction with the bearer and passes the ReactionState through", async () => {
    await login();
    let authorization: string | null = null;
    let sentBody: unknown;
    server.use(
      http.put(`${env.API_URL}/videos/:id/reaction`, async ({ request }) => {
        authorization = request.headers.get("authorization");
        sentBody = await request.json();
        return HttpResponse.json<ReactionState>({ like_count: 321, my_reaction: "like" });
      })
    );

    const res = await put(VIDEO_ID, { value: "like", extra: "dropped" });

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ like_count: 321, my_reaction: "like" });
    expect(authorization).toBe("Bearer viewer-at");
    expect(sentBody).toEqual({ value: "like" });
  });

  it("returns 401 UNAUTHORIZED without a session and never calls upstream", async () => {
    let upstreamCalls = 0;
    server.use(
      http.put(`${env.API_URL}/videos/:id/reaction`, () => {
        upstreamCalls++;
        return HttpResponse.json<ReactionState>({ like_count: 1, my_reaction: "like" });
      })
    );

    const res = await put(VIDEO_ID, { value: "like" });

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
      http.put(`${env.API_URL}/videos/:id/reaction`, () => {
        upstreamCalls++;
        return HttpResponse.json<ReactionState>({ like_count: 1, my_reaction: "like" });
      })
    );

    const res = await put(VIDEO_ID, body);

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
    expect(upstreamCalls).toBe(0);
  });

  it("passes an upstream 400 VALIDATION_ERROR through", async () => {
    await login();
    server.use(
      http.put(`${env.API_URL}/videos/:id/reaction`, () =>
        HttpResponse.json(validationEnvelope("id must be 11 characters"), { status: 400 })
      )
    );

    const res = await put("short", { value: "like" });

    expect(res.status).toBe(400);
    expect(await res.json()).toEqual(validationEnvelope("id must be 11 characters"));
  });

  it("passes 404 VIDEO_NOT_FOUND through", async () => {
    await login();

    const res = await put(MISSING_VIDEO_ID, { value: "dislike" });

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "VIDEO_NOT_FOUND" });
  });

  it("passes 409 VIDEO_NOT_READY through", async () => {
    await login();

    const res = await put(PROCESSING_VIDEO_ID, { value: "like" });

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ statusCode: 409, error: "VIDEO_NOT_READY" });
  });
});

describe("DELETE /api/videos/[id]/reaction", () => {
  it("clears the reaction with the bearer and passes the ReactionState through", async () => {
    await login();
    let authorization: string | null = null;
    server.use(
      http.delete(`${env.API_URL}/videos/:id/reaction`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return HttpResponse.json<ReactionState>({ like_count: 320, my_reaction: null });
      })
    );

    const res = await del(VIDEO_ID);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ like_count: 320, my_reaction: null });
    expect(authorization).toBe("Bearer viewer-at");
  });

  it("returns 401 UNAUTHORIZED without a session", async () => {
    const res = await del(VIDEO_ID);

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
  });

  it("passes 404 VIDEO_NOT_FOUND through", async () => {
    await login();

    const res = await del(MISSING_VIDEO_ID);

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "VIDEO_NOT_FOUND" });
  });

  it("passes 409 VIDEO_NOT_READY through", async () => {
    await login();

    const res = await del(PROCESSING_VIDEO_ID);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ statusCode: 409, error: "VIDEO_NOT_READY" });
  });
});
