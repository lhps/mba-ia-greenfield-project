import { forwardAuthed } from "@/lib/api/forward-authed";
import { upstream } from "@/lib/api/upstream";

type RouteContext = { params: Promise<{ nickname: string }> };

// Subscribes the viewer to a channel; answers the new SubscriptionStateDto
// (per phase-06-social-interactions-frontend/TD-05).
export async function PUT(_request: Request, { params }: RouteContext) {
  const { nickname } = await params;
  return forwardAuthed((headers) =>
    upstream.PUT("/channels/{nickname}/subscription", {
      params: { path: { nickname } },
      headers,
    })
  );
}

// Unsubscribes the viewer from a channel; answers the new SubscriptionStateDto.
export async function DELETE(_request: Request, { params }: RouteContext) {
  const { nickname } = await params;
  return forwardAuthed((headers) =>
    upstream.DELETE("/channels/{nickname}/subscription", {
      params: { path: { nickname } },
      headers,
    })
  );
}
