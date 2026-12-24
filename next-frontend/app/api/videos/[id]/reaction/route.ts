import { forwardAuthed } from "@/lib/api/forward-authed";
import { invalidReactionResponse, readReactionBody } from "@/lib/api/reaction-body";
import { upstream } from "@/lib/api/upstream";

type RouteContext = { params: Promise<{ id: string }> };

// Sets the viewer's like/dislike on a video; answers the new ReactionStateDto
// (per phase-06-social-interactions-frontend/TD-05).
export async function PUT(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const body = await readReactionBody(request);
  if (!body) return invalidReactionResponse();

  return forwardAuthed((headers) =>
    upstream.PUT("/videos/{id}/reaction", { params: { path: { id } }, body, headers })
  );
}

// Clears the viewer's reaction on a video; answers the new ReactionStateDto.
export async function DELETE(_request: Request, { params }: RouteContext) {
  const { id } = await params;
  return forwardAuthed((headers) =>
    upstream.DELETE("/videos/{id}/reaction", { params: { path: { id } }, headers })
  );
}
