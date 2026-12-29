import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";

// Trusted proxy hops in front of Next, switchable per test (lib/env is already loaded by the
// MSW setup file, so override the parsed value rather than process.env).
const proxy = vi.hoisted(() => ({ trustedHops: 1 }));
vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return {
    env: new Proxy(actual.env, {
      get: (target, key, receiver) =>
        key === "TRUSTED_PROXY_HOPS" ? proxy.trustedHops : Reflect.get(target, key, receiver),
    }),
  };
});
import { http } from "msw";

import type { PublicVideoPage } from "@/lib/api/contracts";
import { env } from "@/lib/env";
import {
  buildSearchPage,
  SEARCH_PAGE_2_CURSOR,
  SEARCH_TERM,
  THROTTLED_SEARCH_TERM,
} from "@/mocks/factories/videos";
import { server } from "@/mocks/server";

let GET: (request: Request) => Promise<Response>;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ GET } = await import("@/app/api/videos/search/route"));
});

const get = (search = "", headers: Record<string, string> = {}) =>
  GET(new Request(`http://localhost/api/videos/search${search}`, { headers }));

function captureUpstream() {
  const captured: { url?: URL; headers?: Headers } = {};
  server.use(
    http.get(`${env.API_URL}/videos/search`, ({ request }) => {
      captured.url = new URL(request.url);
      captured.headers = request.headers;
      return undefined; // fall through to the shared fixture handler
    })
  );
  return captured;
}

beforeEach(() => {
  proxy.trustedHops = 1;
});

describe("GET /api/videos/search", () => {
  it("answers the first results page for a valid term", async () => {
    const res = await get("?q=ab&limit=24");

    expect(res.status).toBe(200);
    const page = (await res.json()) as PublicVideoPage;
    expect(page).toEqual(buildSearchPage("ab", null));
  });

  it("forwards q, cursor and limit and passes the next page through", async () => {
    const captured = captureUpstream();

    const res = await get(`?q=${SEARCH_TERM}&limit=24&cursor=${SEARCH_PAGE_2_CURSOR}`);

    expect(res.status).toBe(200);
    const page = (await res.json()) as PublicVideoPage;
    expect(page).toEqual(buildSearchPage(SEARCH_TERM, SEARCH_PAGE_2_CURSOR));
    expect(page.next_cursor).toBeNull();
    expect(captured.url?.searchParams.get("q")).toBe(SEARCH_TERM);
    expect(captured.url?.searchParams.get("cursor")).toBe(SEARCH_PAGE_2_CURSOR);
    expect(captured.url?.searchParams.get("limit")).toBe("24");
  });

  it("passes 400 VALIDATION_ERROR through for a one-character term", async () => {
    const res = await get("?q=a&limit=24");

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
  });

  it("passes the upstream 429 throttler body through", async () => {
    const res = await get(`?q=${THROTTLED_SEARCH_TERM}&limit=24`);

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      statusCode: 429,
      message: "ThrottlerException: Too Many Requests",
    });
  });

  it("forwards the visitor address from the trusted proxy hop", async () => {
    const captured = captureUpstream();

    await get(`?q=${SEARCH_TERM}`, { "x-forwarded-for": "6.6.6.6, 203.0.113.7" });

    expect(captured.headers?.get("x-forwarded-for")).toBe("203.0.113.7");
  });

  it("does not send X-Forwarded-For without a trusted proxy hop", async () => {
    proxy.trustedHops = 0;
    const captured = captureUpstream();

    await get(`?q=${SEARCH_TERM}`, { "x-forwarded-for": "203.0.113.7" });

    expect(captured.headers?.get("x-forwarded-for")).toBeNull();
  });
});
