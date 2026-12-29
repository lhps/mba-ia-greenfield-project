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
  buildCatalogPage,
  buildCategoryPage,
  CATALOG_PAGE_2_CURSOR,
  POPULATED_CATEGORY_SLUG,
} from "@/mocks/factories/videos";
import { server } from "@/mocks/server";

let GET: (request: Request) => Promise<Response>;

// openapi-fetch binds fetch at client creation — load the route after MSW patched it.
beforeAll(async () => {
  ({ GET } = await import("@/app/api/videos/route"));
});

const get = (search = "", headers: Record<string, string> = {}) =>
  GET(new Request(`http://localhost/api/videos${search}`, { headers }));

function captureUpstream() {
  const captured: { url?: URL; headers?: Headers } = {};
  server.use(
    http.get(`${env.API_URL}/videos`, ({ request }) => {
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

describe("GET /api/videos", () => {
  it("answers the first catalog page with a next_cursor", async () => {
    const res = await get("?limit=24");

    expect(res.status).toBe(200);
    const page = (await res.json()) as PublicVideoPage;
    expect(page).toEqual(buildCatalogPage(null));
    expect(page.items).toHaveLength(24);
    expect(page.next_cursor).toBe(CATALOG_PAGE_2_CURSOR);
  });

  it("forwards cursor and limit and passes the next page through", async () => {
    const captured = captureUpstream();

    const res = await get(`?limit=24&cursor=${CATALOG_PAGE_2_CURSOR}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(buildCatalogPage(CATALOG_PAGE_2_CURSOR));
    expect(captured.url?.searchParams.get("cursor")).toBe(CATALOG_PAGE_2_CURSOR);
    expect(captured.url?.searchParams.get("limit")).toBe("24");
  });

  it("forwards the category filter", async () => {
    const captured = captureUpstream();

    const res = await get(`?limit=24&category=${POPULATED_CATEGORY_SLUG}`);

    expect(res.status).toBe(200);
    expect(await res.json()).toEqual(buildCategoryPage(POPULATED_CATEGORY_SLUG));
    expect(captured.url?.searchParams.get("category")).toBe(POPULATED_CATEGORY_SLUG);
  });

  it("omits category upstream when the query has none", async () => {
    const captured = captureUpstream();

    await get("?limit=24");

    expect(captured.url?.searchParams.has("category")).toBe(false);
  });

  it("passes 404 CATEGORY_NOT_FOUND through for an unknown slug", async () => {
    const res = await get("?category=desconhecida");

    expect(res.status).toBe(404);
    expect(await res.json()).toMatchObject({ statusCode: 404, error: "CATEGORY_NOT_FOUND" });
  });

  it("passes 400 VALIDATION_ERROR through for a tampered cursor", async () => {
    const res = await get("?cursor=tampered");

    expect(res.status).toBe(400);
    expect(await res.json()).toMatchObject({ statusCode: 400, error: "VALIDATION_ERROR" });
  });

  it("forwards the visitor address from the trusted proxy hop", async () => {
    const captured = captureUpstream();

    await get("?limit=24", { "x-forwarded-for": "6.6.6.6, 203.0.113.7", "user-agent": "UA-1" });

    expect(captured.headers?.get("x-forwarded-for")).toBe("203.0.113.7");
    expect(captured.headers?.get("user-agent")).toBe("UA-1");
  });

  it("does not send X-Forwarded-For without a trusted proxy hop", async () => {
    proxy.trustedHops = 0;
    const captured = captureUpstream();

    await get("?limit=24", { "x-forwarded-for": "203.0.113.7" });

    expect(captured.headers?.get("x-forwarded-for")).toBeNull();
  });

  it("never sends a bearer upstream", async () => {
    const captured = captureUpstream();

    await get("?limit=24");

    expect(captured.headers?.get("authorization")).toBeNull();
  });
});
