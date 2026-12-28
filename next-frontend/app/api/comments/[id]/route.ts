import { forwardAuthed } from "@/lib/api/forward-authed";
import { upstream } from "@/lib/api/upstream";

type RouteContext = { params: Promise<{ id: string }> };

// Author deletes a comment; 204 passed through (per phase-06-social-interactions-frontend/TD-05).
export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  return forwardAuthed((headers) =>
    upstream.DELETE("/comments/{id}", { params: { path: { id } }, headers })
  );
}
