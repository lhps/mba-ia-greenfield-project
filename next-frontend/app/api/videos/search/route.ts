import { forwardPublic } from "@/lib/api/forward-authed";
import { clientForwardingHeaders, paginationQuery } from "@/lib/api/forwarding";
import { upstream } from "@/lib/api/upstream";

// Next pages of the search results; the visitor address is forwarded so the upstream search
// throttle is per visitor (per phase-07-home-search-frontend/TD-05, phase-07-home-search/TD-07).
// `q` is forwarded as received — its 2–100 rule stays upstream; 400, 404 and the 429 throttler
// body pass through as received.
export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const query: { q: string; cursor?: string; limit?: number; category?: string } = {
    q: params.get("q") ?? "",
    ...paginationQuery(request),
  };
  const category = params.get("category");
  if (category) query.category = category;

  return forwardPublic((headers) =>
    upstream.GET("/videos/search", {
      params: { query },
      headers: { ...headers, ...clientForwardingHeaders(request) },
    })
  );
}
