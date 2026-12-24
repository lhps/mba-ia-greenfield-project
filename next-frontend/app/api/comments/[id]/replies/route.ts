import { forwardOptionalAuth } from "@/lib/api/forward-authed";
import { paginationQuery } from "@/lib/api/forwarding";
import { upstream } from "@/lib/api/upstream";

type RouteContext = { params: Promise<{ id: string }> };

// Replies of a root comment ("N replies" toggle and "Show more replies"); bearer only when
// logged in (per phase-06-social-interactions-frontend/TD-02 revision, TD-05).
export async function GET(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const query = paginationQuery(request);
  return forwardOptionalAuth((headers) =>
    upstream.GET("/comments/{id}/replies", { params: { path: { id }, query }, headers })
  );
}
