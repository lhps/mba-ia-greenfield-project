import { describe, it, expect, beforeAll, beforeEach, vi } from "vitest";

// One trusted proxy in front of Next (lib/env is already loaded by the MSW setup file).
vi.mock("@/lib/env", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/env")>();
  return {
    env: new Proxy(actual.env, {
      get: (target, key, receiver) =>
        key === "TRUSTED_PROXY_HOPS" ? 1 : Reflect.get(target, key, receiver),
    }),
  };
});

// The visitor's request headers as `headers()` returns them inside a Server Component.
const visitor = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: vi.fn(async () => visitor.headers) }));

import { http, HttpResponse } from "msw";

import { env } from "@/lib/env";
import {
  buildCatalogPage,
  buildCategoryList,
  buildCategoryPage,
  buildSearchPage,
  POPULATED_CATEGORY_SLUG,
  SEARCH_TERM,
  THROTTLED_SEARCH_TERM,
} from "@/mocks/factories/videos";
import { server } from "@/mocks/server";

type Listings = typeof import("@/lib/api/listings");
let listings: Listings;

// openapi-fetch binds fetch at client creation — load the module after MSW patched it.
beforeAll(async () => {
  listings = await import("@/lib/api/listings");
});

function captureUpstream(path: string) {
  const captured: { url?: URL; headers?: Headers; init?: RequestCache } = {};
  server.use(
    http.get(`${env.API_URL}${path}`, ({ request }) => {
      captured.url = new URL(request.url);
      captured.headers = request.headers;
      captured.init = request.cache;
      return undefined; // fall through to the shared fixture handler
    })
  );
  return captured;
}

beforeEach(() => {
  visitor.headers = new Headers({
    "user-agent": "UA-1",
    "x-forwarded-for": "6.6.6.6, 203.0.113.7",
  });
});

describe("getCatalogFirstPage", () => {
  it("asks for 24 items, uncached, with the visitor address", async () => {
    const captured = captureUpstream("/videos");

    const result = await listings.getCatalogFirstPage();

    expect(result).toEqual({ status: "ok", data: buildCatalogPage(null) });
    expect(captured.url?.searchParams.get("limit")).toBe("24");
    expect(captured.url?.searchParams.has("category")).toBe(false);
    expect(captured.init).toBe("no-store");
    expect(captured.headers?.get("x-forwarded-for")).toBe("203.0.113.7");
    expect(captured.headers?.get("user-agent")).toBe("UA-1");
  });

  it("sends the category filter", async () => {
    const captured = captureUpstream("/videos");

    const result = await listings.getCatalogFirstPage(POPULATED_CATEGORY_SLUG);

    expect(result).toEqual({ status: "ok", data: buildCategoryPage(POPULATED_CATEGORY_SLUG) });
    expect(captured.url?.searchParams.get("category")).toBe(POPULATED_CATEGORY_SLUG);
  });

  it("maps 404 CATEGORY_NOT_FOUND to category-not-found", async () => {
    await expect(listings.getCatalogFirstPage("desconhecida")).resolves.toEqual({
      status: "category-not-found",
    });
  });

  it("throws on any other upstream failure", async () => {
    server.use(
      http.get(`${env.API_URL}/videos`, () =>
        HttpResponse.json(
          { statusCode: 500, error: "INTERNAL_SERVER_ERROR", message: "boom", code: null },
          { status: 500 }
        )
      )
    );

    await expect(listings.getCatalogFirstPage()).rejects.toThrow("GET /videos failed with 500");
  });
});

describe("getSearchFirstPage", () => {
  it("asks for 24 results for q, uncached, with the visitor address", async () => {
    const captured = captureUpstream("/videos/search");

    const result = await listings.getSearchFirstPage(SEARCH_TERM);

    expect(result).toEqual({ status: "ok", data: buildSearchPage(SEARCH_TERM, null) });
    expect(captured.url?.searchParams.get("q")).toBe(SEARCH_TERM);
    expect(captured.url?.searchParams.get("limit")).toBe("24");
    expect(captured.init).toBe("no-store");
    expect(captured.headers?.get("x-forwarded-for")).toBe("203.0.113.7");
  });

  it("maps 429 to rate-limited", async () => {
    await expect(listings.getSearchFirstPage(THROTTLED_SEARCH_TERM)).resolves.toEqual({
      status: "rate-limited",
    });
  });

  it("maps 400 to invalid", async () => {
    await expect(listings.getSearchFirstPage("a")).resolves.toEqual({ status: "invalid" });
  });
});

describe("getCategories", () => {
  it("returns the category list, uncached", async () => {
    const captured = captureUpstream("/categories");

    const result = await listings.getCategories();

    expect(result).toEqual({ status: "ok", data: buildCategoryList() });
    expect(captured.init).toBe("no-store");
  });
});
