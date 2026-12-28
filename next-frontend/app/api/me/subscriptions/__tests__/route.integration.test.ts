import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

import type { SubscribedChannelPage } from "@/lib/api/contracts";
import { buildSubscribedChannelPage, CHANNELS_PAGE_2_CURSOR } from "@/mocks/factories/channels";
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

let GET: (request: Request) => Promise<Response>;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ GET } = await import("@/app/api/me/subscriptions/route"));
});

const { setSession } = await import("@/lib/auth/session");
const { env } = await import("@/lib/env");

const get = (search = "") => GET(new Request(`http://localhost/api/me/subscriptions${search}`));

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

describe("GET /api/me/subscriptions", () => {
  it("answers the first page with the bearer and a next_cursor", async () => {
    await login();
    let authorization: string | null = null;
    server.use(
      http.get(`${env.API_URL}/me/subscriptions`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return undefined; // fall through to the shared fixture handler
      })
    );

    const res = await get();

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(buildSubscribedChannelPage(null));
    expect(authorization).toBe("Bearer viewer-at");
  });

  it("forwards cursor and limit and passes the next page through", async () => {
    await login();
    let upstreamSearch: URLSearchParams | undefined;
    server.use(
      http.get(`${env.API_URL}/me/subscriptions`, ({ request }) => {
        upstreamSearch = new URL(request.url).searchParams;
        return undefined;
      })
    );

    const res = await get(`?cursor=${CHANNELS_PAGE_2_CURSOR}&limit=6`);

    expect(res.status).toBe(200);
    const page = (await res.json()) as SubscribedChannelPage;
    expect(page).toEqual(buildSubscribedChannelPage(CHANNELS_PAGE_2_CURSOR));
    expect(page.next_cursor).toBeNull();
    expect(upstreamSearch?.get("cursor")).toBe(CHANNELS_PAGE_2_CURSOR);
    expect(upstreamSearch?.get("limit")).toBe("6");
  });

  it("returns 401 UNAUTHORIZED without a session and never calls upstream", async () => {
    let upstreamCalls = 0;
    server.use(
      http.get(`${env.API_URL}/me/subscriptions`, () => {
        upstreamCalls++;
        return HttpResponse.json<SubscribedChannelPage>({ items: [], next_cursor: null });
      })
    );

    const res = await get();

    expect(res.status).toBe(401);
    expect(await res.json()).toMatchObject({ statusCode: 401, error: "UNAUTHORIZED" });
    expect(upstreamCalls).toBe(0);
  });

  it("passes 400 VALIDATION_ERROR through for a tampered cursor", async () => {
    await login();

    const res = await get("?cursor=tampered");

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
  });
});
