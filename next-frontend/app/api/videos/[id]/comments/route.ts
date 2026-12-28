import { NextResponse } from "next/server";

import type { ApiErrorEnvelope, CreateCommentDto } from "@/lib/api/contracts";
import { forwardAuthed, forwardOptionalAuth } from "@/lib/api/forward-authed";
import { paginationQuery } from "@/lib/api/forwarding";
import { upstream } from "@/lib/api/upstream";

type RouteContext = { params: Promise<{ id: string }> };

// Shape check only (text type, optional parent id); the length/trim rules stay upstream.
async function readCommentBody(request: Request): Promise<CreateCommentDto | null> {
  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return null;
  }
  if (typeof raw !== "object" || raw === null) return null;

  const { body, parent_id } = raw as { body?: unknown; parent_id?: unknown };
  if (typeof body !== "string") return null;
  if (parent_id === undefined || parent_id === null) return { body };
  if (typeof parent_id !== "string") return null;
  return { body, parent_id };
}

// Next page of comment roots ("Show more comments"); bearer only when logged in so
// `my_reaction` is filled (per phase-06-social-interactions-frontend/TD-02, TD-05).
export async function GET(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const query = paginationQuery(request);
  return forwardOptionalAuth((headers) =>
    upstream.GET("/videos/{id}/comments", { params: { path: { id }, query }, headers })
  );
}

// Posts a root comment or a reply; 201 CommentDto, 429 throttler body passed through.
export async function POST(request: Request, { params }: RouteContext) {
  const { id } = await params;
  const body = await readCommentBody(request);

  if (!body) {
    return NextResponse.json<ApiErrorEnvelope>(
      {
        statusCode: 400,
        error: "VALIDATION_ERROR",
        message: "body must be a string and parent_id a comment id",
        code: null,
      },
      { status: 400 }
    );
  }

  return forwardAuthed((headers) =>
    upstream.POST("/videos/{id}/comments", { params: { path: { id } }, body, headers })
  );
}
