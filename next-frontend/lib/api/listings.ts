import "server-only";

import { headers } from "next/headers";

import type { Category, PublicVideoPage } from "@/lib/api/contracts";
import { forwardingHeadersFrom } from "@/lib/api/forwarding";
import { upstream } from "@/lib/api/upstream";

// Server-side first pages of the Home grid and the search results, plus the category list,
// read straight from the upstream by the RSC pages — uncached, with the visitor address
// forwarded so the search throttle is per visitor, never one site-wide bucket
// (per phase-07-home-search-frontend/TD-05, phase-07-home-search/TD-02).

export const FIRST_PAGE_LIMIT = 24;

export type ListingResult<T> =
  | { status: "ok"; data: T }
  | { status: "category-not-found" }
  | { status: "rate-limited" }
  | { status: "invalid" };

type UpstreamOutcome<T> = { data?: T; error?: unknown; response: Response };

async function visitorHeaders() {
  return forwardingHeadersFrom(await headers());
}

// Expected outcomes become results; any other failure throws (the page's error boundary).
function toResult<T>(label: string, { data, error, response }: UpstreamOutcome<T>): ListingResult<T> {
  if (data !== undefined && response.ok) return { status: "ok", data };
  const code = (error as { error?: unknown } | undefined)?.error;
  if (response.status === 404 && code === "CATEGORY_NOT_FOUND") {
    return { status: "category-not-found" };
  }
  if (response.status === 429) return { status: "rate-limited" };
  if (response.status === 400) return { status: "invalid" };
  throw new Error(`${label} failed with ${response.status}`);
}

export async function getCatalogFirstPage(category?: string): Promise<ListingResult<PublicVideoPage>> {
  const query: { limit: number; category?: string } = { limit: FIRST_PAGE_LIMIT };
  if (category) query.category = category;
  const outcome = await upstream.GET("/videos", {
    params: { query },
    headers: await visitorHeaders(),
    cache: "no-store",
  });
  return toResult("GET /videos", outcome);
}

export async function getSearchFirstPage(q: string): Promise<ListingResult<PublicVideoPage>> {
  const outcome = await upstream.GET("/videos/search", {
    params: { query: { q, limit: FIRST_PAGE_LIMIT } },
    headers: await visitorHeaders(),
    cache: "no-store",
  });
  return toResult("GET /videos/search", outcome);
}

export async function getCategories(): Promise<ListingResult<Category[]>> {
  const { data, error, response } = await upstream.GET("/categories", {
    headers: await visitorHeaders(),
    cache: "no-store",
  });
  return toResult("GET /categories", { data: data?.items, error, response });
}
