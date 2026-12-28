import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { SubscriptionState } from "@/lib/api/contracts";
import { OTHER_CHANNEL } from "@/mocks/factories/channels";
import { FIXTURE_CHANNEL } from "@/mocks/factories/videos";
import { MISSING_CHANNEL_NICKNAME } from "@/mocks/handlers/videos";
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

type RouteContext = { params: Promise<{ nickname: string }> };
type Handler = (request: Request, context: RouteContext) => Promise<Response>;
let PUT: Handler;
let DELETE: Handler;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ PUT, DELETE } = await import("@/app/api/channels/[nickname]/subscription/route"));
});

const { setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

function call(handler: Handler, method: "PUT" | "DELETE", nickname: string) {
  const request = new Request(`http://localhost/api/channels/${nickname}/subscription`, {
    method,
  });
  return handler(request, { params: Promise.resolve({ nickname }) });
}

const subscribe = (nickname: string) => call(PUT, "PUT", nickname);
const unsubscribe = (nickname: string) => call(DELETE, "DELETE", nickname);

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

describe("PUT /api/channels/[nickname]/subscription", () => {
  it("subscribes with the bearer and passes the SubscriptionState through", async () => {
    await login();
    let authorization: string | null = null;
    server.use(
      http.put(`${env.API_URL}/channels/:nickname/subscription`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return undefined; // fall through to the shared fixture handler
      })
    );

    const res = await subscribe(OTHER_CHANNEL.nickname);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      is_subscribed: true,
      subscriber_count: OTHER_CHANNEL.subscriber_count + 1,
    });
    expect(authorization).toBe("Bearer viewer-at");
  });

  it("returns 401 UNAUTHORIZED without a session and never calls upstream", async () => {
    let upstreamCalls = 0;
    server.use(
      http.put(`${env.API_URL}/channels/:nickname/subscription`, () => {
        upstreamCalls++;
        return HttpResponse.json<SubscriptionState>({ is_subscribed: true, subscriber_count: 1 });
      })
    );

    const res = await subscribe(OTHER_CHANNEL.nickname);

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
    expect(upstreamCalls).toBe(0);
  });

  it("passes 404 CHANNEL_NOT_FOUND through", async () => {
    await login();

    const res = await subscribe(MISSING_CHANNEL_NICKNAME);

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "CHANNEL_NOT_FOUND" });
  });

  it("passes 409 SELF_SUBSCRIPTION_NOT_ALLOWED through", async () => {
    await login();

    const res = await subscribe(FIXTURE_CHANNEL.nickname);

    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({
      statusCode: 409,
      error: "SELF_SUBSCRIPTION_NOT_ALLOWED",
    });
  });
});

describe("DELETE /api/channels/[nickname]/subscription", () => {
  it("unsubscribes with the bearer and passes the SubscriptionState through", async () => {
    await login();
    let authorization: string | null = null;
    server.use(
      http.delete(`${env.API_URL}/channels/:nickname/subscription`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return undefined; // fall through to the shared fixture handler
      })
    );

    const res = await unsubscribe(OTHER_CHANNEL.nickname);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      is_subscribed: false,
      subscriber_count: OTHER_CHANNEL.subscriber_count,
    });
    expect(authorization).toBe("Bearer viewer-at");
  });

  it("returns 401 UNAUTHORIZED without a session", async () => {
    const res = await unsubscribe(OTHER_CHANNEL.nickname);

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
  });

  it("passes 404 CHANNEL_NOT_FOUND through", async () => {
    await login();

    const res = await unsubscribe(MISSING_CHANNEL_NICKNAME);

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "CHANNEL_NOT_FOUND" });
  });
});
