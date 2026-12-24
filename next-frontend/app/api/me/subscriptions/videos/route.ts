import { forwardAuthed } from "@/lib/api/forward-authed";
import { paginationQuery } from "@/lib/api/forwarding";
import { upstream } from "@/lib/api/upstream";

// Next pages of the subscriptions feed ("Show more"); answers PublicVideoPageDto as-is
// (per phase-06-social-interactions-frontend/TD-04, TD-05).
export async function GET(request: Request) {
  const query = paginationQuery(request);
  return forwardAuthed((headers) =>
    upstream.GET("/me/subscriptions/videos", { params: { query }, headers })
  );
}
