import { forwardPublic } from "@/lib/api/forward-authed";
import { clientForwardingHeaders, paginationQuery } from "@/lib/api/forwarding";
import { upstream } from "@/lib/api/upstream";

// Next pages of the home grid; the visitor address is forwarded (per
// phase-07-home-search-frontend/TD-05, phase-05-video-watch/TD-01 revision). PublicVideoPageDto
// and error envelopes (400, 404 CATEGORY_NOT_FOUND) pass through as received.
export async function GET(request: Request) {
  const query: { cursor?: string; limit?: number; category?: string } = paginationQuery(request);
  const category = new URL(request.url).searchParams.get("category");
  if (category) query.category = category;

  return forwardPublic((headers) =>
    upstream.GET("/videos", {
      params: { query },
      headers: { ...headers, ...clientForwardingHeaders(request) },
    })
  );
}
