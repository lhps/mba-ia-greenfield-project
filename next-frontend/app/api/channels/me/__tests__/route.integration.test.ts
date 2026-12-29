import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { ChannelProfile } from "@/lib/api/contracts";
import { FIXTURE_CHANNEL } from "@/mocks/factories/videos";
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

let GET: () => Promise<Response>;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ GET } = await import("@/app/api/channels/me/route"));
});

const { setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

const expiredToken = () =>
  HttpResponse.json(
    { statusCode: 401, error: "UNAUTHORIZED", message: "Token expired", code: null },
    { status: 401 }
  );

async function login() {
  await setSession({
    accessToken: "old-at",
    refreshToken: "old-rt",
    userId: "u1",
    email: "owner@example.com",
    channelSlug: FIXTURE_CHANNEL.nickname,
  });
}

beforeEach(() => {
  cookieMap.clear();
});

describe("GET /api/channels/me", () => {
  it("answers the viewer's channel with the session bearer", async () => {
    await login();
    let authorization: string | null = null;
    server.use(
      http.get(`${env.API_URL}/channels/me`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return undefined; // fall through to the shared fixture handler
      })
    );

    const res = await GET();

    expect(res.status).toBe(200);
    const body = (await res.json()) as ChannelProfile;
    expect(body).toMatchObject({ name: FIXTURE_CHANNEL.name, nickname: FIXTURE_CHANNEL.nickname });
    expect(authorization).toBe("Bearer old-at");
  });

  it("returns 401 UNAUTHORIZED without a session and never calls upstream", async () => {
    let upstreamCalls = 0;
    server.use(
      http.get(`${env.API_URL}/channels/me`, () => {
        upstreamCalls++;
        return expiredToken();
      })
    );

    const res = await GET();

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
    expect(upstreamCalls).toBe(0);
  });

  it("refreshes once on an upstream 401 and replays with the new token", async () => {
    await login();
    let refreshCalls = 0;
    const seenTokens: (string | null)[] = [];
    server.use(
      http.get(`${env.API_URL}/channels/me`, ({ request }) => {
        const authorization = request.headers.get("authorization");
        seenTokens.push(authorization);
        return authorization === "Bearer new-at" ? undefined : expiredToken();
      }),
      http.post(`${env.API_URL}/auth/refresh`, () => {
        refreshCalls++;
        return HttpResponse.json({ access_token: "new-at", refresh_token: "new-rt" });
      })
    );

    const res = await GET();

    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ nickname: FIXTURE_CHANNEL.nickname });
    expect(refreshCalls).toBe(1);
    expect(seenTokens).toEqual(["Bearer old-at", "Bearer new-at"]);
  });

  it("returns 401 when the refresh fails", async () => {
    await login();
    server.use(
      http.get(`${env.API_URL}/channels/me`, () => expiredToken()),
      http.post(`${env.API_URL}/auth/refresh`, () =>
        HttpResponse.json(
          { statusCode: 401, error: "INVALID_REFRESH_TOKEN", message: "Invalid", code: null },
          { status: 401 }
        )
      )
    );

    const res = await GET();

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
  });
});
