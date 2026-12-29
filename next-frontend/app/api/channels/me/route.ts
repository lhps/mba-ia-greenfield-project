import { forwardAuthed } from "@/lib/api/forward-authed";
import { upstream } from "@/lib/api/upstream";

// The viewer's channel for the Account panel, fetched client-side after hydration; answers
// ChannelProfileDto as-is (per phase-07-home-search-frontend/TD-02, phase-06-social-interactions-frontend/TD-05).
export async function GET() {
  return forwardAuthed((headers) => upstream.GET("/channels/me", { headers }));
}
