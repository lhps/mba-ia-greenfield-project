import { http, HttpResponse, type JsonBodyType } from "msw";

import type {
  ApiErrorEnvelope,
  Comment,
  CommentPage,
  CreateCommentDto,
  ReactionState,
  SetReactionDto,
} from "@/lib/api/contracts";
import { env } from "@/lib/env";
import {
  buildComment,
  buildRepliesPage,
  buildRootsPage,
  FIXTURE_COMMENT_AUTHOR,
  fixtureComments,
  ROOTS_PAGE_2_CURSOR,
  toPlaceholder,
} from "@/mocks/factories/comments";
import { errorEnvelope, unauthorizedEnvelope, validationEnvelope } from "@/mocks/factories/errors";
import { isNotReadyVideo, MISSING_VIDEO_ID } from "@/mocks/handlers/videos";

// Reserved trigger: a POST with this exact body → 429 (throttler body, no domain `error` code).
export const RATE_LIMIT_COMMENT_BODY = "rate-limit-trigger";
const COMMENT_BODY_MAX_LENGTH = 2000;

// Deletes are remembered so the next read shows the outcome (removed root / placeholder).
// Module state outlives `server.resetHandlers()`; Vitest clears it in mocks/setup.ts.
const deletedCommentIds = new Set<string>();
export const resetCommentFixtures = () => deletedCommentIds.clear();

// Plain `Response` return type so resolvers can mix success and error bodies; `T` still checks the body.
function json<T extends JsonBodyType>(body: T, status = 200): Response {
  return HttpResponse.json<T>(body, { status });
}
const fail = (envelope: ApiErrorEnvelope): Response => json(envelope, envelope.statusCode);

const videoNotFound = () => fail(errorEnvelope(404, "VIDEO_NOT_FOUND", "Video not found"));
const videoNotReady = () => fail(errorEnvelope(409, "VIDEO_NOT_READY", "Video is not ready"));
const commentNotFound = () => fail(errorEnvelope(404, "COMMENT_NOT_FOUND", "Comment not found"));

const isAuthed = (request: Request) => Boolean(request.headers.get("authorization"));

function readCursor(request: Request, validCursors: readonly string[]) {
  const cursor = new URL(request.url).searchParams.get("cursor");
  if (cursor === null || cursor === "") return { cursor: null, valid: true };
  return { cursor, valid: validCursors.includes(cursor) };
}

// Current view of a fixture comment, applying remembered deletes. undefined = does not exist.
function liveComment(id: string): Comment | undefined {
  const comment = fixtureComments.get(id);
  if (!comment) return undefined;
  if (!deletedCommentIds.has(id)) return comment;
  return comment.reply_count > 0 ? toPlaceholder(comment) : undefined;
}

function withViewerState(page: CommentPage, authed: boolean): CommentPage {
  if (authed) return page;
  return {
    ...page,
    items: page.items.map((c) => ({ ...c, my_reaction: null })),
  };
}

const isOwn = (comment: Comment) => comment.author?.nickname === FIXTURE_COMMENT_AUTHOR.nickname;

function isReactionBody(body: unknown): body is SetReactionDto {
  const value = (body as { value?: unknown } | null)?.value;
  return value === "like" || value === "dislike";
}

export const handlers = [
  // GET /videos/{id}/comments — roots newest first, optional auth.
  http.get(`${env.API_URL}/videos/:id/comments`, ({ params, request }) => {
    if (String(params.id) === MISSING_VIDEO_ID) return videoNotFound();
    const { cursor, valid } = readCursor(request, [ROOTS_PAGE_2_CURSOR]);
    if (!valid) return fail(validationEnvelope("Pagination cursor is invalid"));
    const page = buildRootsPage(cursor);
    const items = page.items
      .map((c) => liveComment(c.id))
      .filter((c): c is Comment => c !== undefined);
    return json<CommentPage>(withViewerState({ ...page, items }, isAuthed(request)));
  }),

  // POST /videos/{id}/comments
  http.post(`${env.API_URL}/videos/:id/comments`, async ({ params, request }) => {
    if (!isAuthed(request)) return fail(unauthorizedEnvelope());
    const id = String(params.id);
    if (id === MISSING_VIDEO_ID) return videoNotFound();
    if (isNotReadyVideo(id)) return videoNotReady();

    const dto = (await request.json()) as Partial<CreateCommentDto> | null;
    const body = typeof dto?.body === "string" ? dto.body.trim() : "";
    if (body === RATE_LIMIT_COMMENT_BODY) {
      return HttpResponse.json(
        { statusCode: 429, message: "ThrottlerException: Too Many Requests" },
        { status: 429 }
      );
    }
    if (body.length === 0 || body.length > COMMENT_BODY_MAX_LENGTH) {
      return fail(validationEnvelope("body must be between 1 and 2000 characters"));
    }
    const parentId = dto?.parent_id ?? null;
    if (parentId !== null && liveComment(parentId)?.deleted !== false) return commentNotFound();

    return json<Comment>(
      buildComment({
        id: crypto.randomUUID(),
        parent_id: parentId,
        body,
        author: FIXTURE_COMMENT_AUTHOR,
        created_at: new Date().toISOString(),
      }),
      201
    );
  }),

  // GET /comments/{id}/replies — oldest first, optional auth.
  http.get(`${env.API_URL}/comments/:id/replies`, ({ params, request }) => {
    const root = liveComment(String(params.id));
    if (!root || root.parent_id !== null) return commentNotFound();
    const { valid } = readCursor(request, []);
    if (!valid) return fail(validationEnvelope("Pagination cursor is invalid"));
    return json<CommentPage>(withViewerState(buildRepliesPage(root), isAuthed(request)));
  }),

  // DELETE /comments/{id} — author only.
  http.delete(`${env.API_URL}/comments/:id`, ({ params, request }) => {
    if (!isAuthed(request)) return fail(unauthorizedEnvelope());
    const id = String(params.id);
    const comment = liveComment(id);
    if (!comment || comment.deleted) return commentNotFound();
    if (!isOwn(comment)) {
      return fail(
        errorEnvelope(403, "COMMENT_ACCESS_DENIED", "You are not the author of this comment")
      );
    }
    deletedCommentIds.add(id);
    return new HttpResponse(null, { status: 204 });
  }),

  // PUT /comments/{id}/reaction
  http.put(`${env.API_URL}/comments/:id/reaction`, async ({ params, request }) => {
    if (!isAuthed(request)) return fail(unauthorizedEnvelope());
    const body: unknown = await request.json();
    if (!isReactionBody(body)) return fail(validationEnvelope("value must be like or dislike"));
    const comment = liveComment(String(params.id));
    if (!comment || comment.deleted) return commentNotFound();
    return json<ReactionState>({
      like_count: comment.like_count + (body.value === "like" ? 1 : 0),
      my_reaction: body.value,
    });
  }),

  // DELETE /comments/{id}/reaction
  http.delete(`${env.API_URL}/comments/:id/reaction`, ({ params, request }) => {
    if (!isAuthed(request)) return fail(unauthorizedEnvelope());
    const comment = liveComment(String(params.id));
    if (!comment || comment.deleted) return commentNotFound();
    return json<ReactionState>({
      like_count: comment.like_count,
      my_reaction: null,
    });
  }),
];
