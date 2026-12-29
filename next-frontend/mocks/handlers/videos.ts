import { http, HttpResponse } from "msw";

import type {
  PresignedUrl,
  PublicVideoPage,
  ReactionState,
  VideoDetail,
  VideoSuggestions,
} from "@/lib/api/contracts";
import { env } from "@/lib/env";
import { OTHER_CHANNEL } from "@/mocks/factories/channels";
import { errorEnvelope, unauthorizedEnvelope, validationEnvelope } from "@/mocks/factories/errors";
import {
  buildCatalogPage,
  buildCategoryList,
  buildCategoryPage,
  buildDraftVideoDetail,
  buildFailingNextPage,
  buildPresignedUrl,
  buildSearchPage,
  buildSuggestionList,
  buildThrottledNextPage,
  buildVideoDetail,
  CATALOG_PAGE_2_CURSOR,
  FAILING_NEXT_CATEGORY_SLUG,
  FAILING_NEXT_CURSOR,
  FIXTURE_STORAGE_URL,
  SEARCH_PAGE_2_CURSOR,
  SEARCH_TERM,
  THROTTLED_NEXT_CURSOR,
  THROTTLED_NEXT_SEARCH_TERM,
  THROTTLED_SEARCH_TERM,
} from "@/mocks/factories/videos";

// Reserved trigger table by public_id (11 chars; shared with E2E — must not collide with auth triggers).
export const MISSING_VIDEO_ID = "missing0000"; // 404 VIDEO_NOT_FOUND on every endpoint
export const PROCESSING_VIDEO_ID = "processing0"; // processing draft; 409 on stream/views/download
export const FAILED_VIDEO_ID = "failed00000"; // failed draft; 409 on stream/views/download
export const NOT_OWNED_VIDEO_ID = "notowned000"; // download 403 VIDEO_ACCESS_DENIED
export const OTHER_CHANNEL_VIDEO_ID = "othervideo1"; // ready video of "other_channel" (social E2E)
export const MISSING_CHANNEL_VIDEO_ID = "missingchan"; // ready video of "missing-channel" → subscription 404
export const MISSING_CHANNEL_NICKNAME = "missing-channel";
// Any other public_id → a ready, published video of the "pixel_point" channel.

const notFound = () =>
  HttpResponse.json(errorEnvelope(404, "VIDEO_NOT_FOUND", "Video not found"), {
    status: 404,
  });

const notReady = () =>
  HttpResponse.json(errorEnvelope(409, "VIDEO_NOT_READY", "Video is not ready for playback"), {
    status: 409,
  });

export function isNotReadyVideo(id: string) {
  return id === PROCESSING_VIDEO_ID || id === FAILED_VIDEO_ID;
}

function detailFor(id: string): VideoDetail {
  if (id === PROCESSING_VIDEO_ID) return buildDraftVideoDetail(id, "processing");
  if (id === FAILED_VIDEO_ID) return buildDraftVideoDetail(id, "failed");
  if (id === OTHER_CHANNEL_VIDEO_ID) {
    return buildVideoDetail({
      public_id: id,
      title: "A video from another channel",
      thumbnail_url: `${FIXTURE_STORAGE_URL}/thumbnails/${id}.jpg`,
      like_count: 1_200,
      comment_count: 4_256,
      channel: OTHER_CHANNEL,
    });
  }
  if (id === MISSING_CHANNEL_VIDEO_ID) {
    return buildVideoDetail({
      public_id: id,
      thumbnail_url: `${FIXTURE_STORAGE_URL}/thumbnails/${id}.jpg`,
      channel: {
        nickname: MISSING_CHANNEL_NICKNAME,
        name: "Vanished Channel",
        subscriber_count: 3,
        is_subscribed: false,
      },
    });
  }
  return buildVideoDetail({
    public_id: id,
    thumbnail_url: `${FIXTURE_STORAGE_URL}/thumbnails/${id}.jpg`,
  });
}

// ─── Catalog / search helpers ─────────────────────────────────────────────────

const invalidQuery = (message: string) =>
  HttpResponse.json(validationEnvelope(message), { status: 400 });

const categoryNotFound = () =>
  HttpResponse.json(errorEnvelope(404, "CATEGORY_NOT_FOUND", "Category not found"), {
    status: 404,
  });

const throttled = () =>
  HttpResponse.json(
    { statusCode: 429, message: "ThrottlerException: Too Many Requests" },
    { status: 429 }
  );

// The reserved "next page fails once" fixtures alternate failure / success per call, so a
// retry succeeds and a re-run of the same E2E flow starts with a failure again.
const nextPageFailures = { catalog: 0, search: 0 };
function failsThisTime(key: keyof typeof nextPageFailures): boolean {
  nextPageFailures[key] += 1;
  return nextPageFailures[key] % 2 === 1;
}

// `limit` must be an integer 1–50 when present (upstream rule).
function hasInvalidLimit(params: URLSearchParams): boolean {
  const raw = params.get("limit");
  if (raw === null) return false;
  const limit = Number(raw);
  return !Number.isInteger(limit) || limit < 1 || limit > 50;
}

// Returns the cursor, null for the first page, or undefined when it is not one of `valid`.
function readListCursor(params: URLSearchParams, ...valid: string[]): string | null | undefined {
  const cursor = params.get("cursor");
  if (cursor === null || cursor === "") return null;
  return valid.includes(cursor) ? cursor : undefined;
}

const knownCategory = (slug: string) => buildCategoryList().some((c) => c.slug === slug);

export const handlers = [
  // GET /videos — public catalog, newest first, optional category filter.
  http.get(`${env.API_URL}/videos`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    if (hasInvalidLimit(params)) return invalidQuery("limit must be between 1 and 50");
    const category = params.get("category");
    if (category && !knownCategory(category)) return categoryNotFound();

    if (category === FAILING_NEXT_CATEGORY_SLUG) {
      const cursor = readListCursor(params, FAILING_NEXT_CURSOR);
      if (cursor === undefined) return invalidQuery("Pagination cursor is invalid");
      if (cursor !== null && failsThisTime("catalog")) {
        return HttpResponse.json(
          errorEnvelope(500, "INTERNAL_SERVER_ERROR", "Internal server error"),
          { status: 500 }
        );
      }
      return HttpResponse.json<PublicVideoPage>(buildFailingNextPage(cursor));
    }

    const cursor = readListCursor(params, CATALOG_PAGE_2_CURSOR);
    if (cursor === undefined) return invalidQuery("Pagination cursor is invalid");
    if (category) return HttpResponse.json<PublicVideoPage>(buildCategoryPage(category));
    return HttpResponse.json<PublicVideoPage>(buildCatalogPage(cursor));
  }),

  // GET /videos/search — registered before /videos/:id so "search" is not read as an id.
  http.get(`${env.API_URL}/videos/search`, ({ request }) => {
    const params = new URL(request.url).searchParams;
    const term = (params.get("q") ?? "").trim();
    if (term.length < 2 || term.length > 100) {
      return invalidQuery("q must be between 2 and 100 characters");
    }
    if (hasInvalidLimit(params)) return invalidQuery("limit must be between 1 and 50");
    const category = params.get("category");
    if (category && !knownCategory(category)) return categoryNotFound();
    if (term === THROTTLED_SEARCH_TERM) return throttled();

    if (term === THROTTLED_NEXT_SEARCH_TERM) {
      const cursor = readListCursor(params, THROTTLED_NEXT_CURSOR);
      if (cursor === undefined) return invalidQuery("Pagination cursor is invalid");
      if (cursor !== null && failsThisTime("search")) return throttled();
      return HttpResponse.json<PublicVideoPage>(buildThrottledNextPage(cursor));
    }

    const cursor = readListCursor(params, SEARCH_PAGE_2_CURSOR);
    if (cursor === undefined || (cursor !== null && term !== SEARCH_TERM)) {
      return invalidQuery("Pagination cursor is invalid");
    }
    return HttpResponse.json<PublicVideoPage>(buildSearchPage(term, cursor));
  }),

  // GET /videos/{id}
  http.get(`${env.API_URL}/videos/:id`, ({ params }) => {
    const id = String(params.id);
    if (id === MISSING_VIDEO_ID) return notFound();
    return HttpResponse.json<VideoDetail>(detailFor(id));
  }),

  // GET /videos/{id}/suggestions
  http.get(`${env.API_URL}/videos/:id/suggestions`, ({ params }) => {
    if (String(params.id) === MISSING_VIDEO_ID) return notFound();
    return HttpResponse.json<VideoSuggestions>({
      items: buildSuggestionList(),
    });
  }),

  // GET /videos/{id}/stream
  http.get(`${env.API_URL}/videos/:id/stream`, ({ params }) => {
    const id = String(params.id);
    if (id === MISSING_VIDEO_ID) return notFound();
    if (isNotReadyVideo(id)) return notReady();
    return HttpResponse.json<PresignedUrl>(buildPresignedUrl(id, "videos"));
  }),

  // GET /videos/{id}/download — owner-only upstream; the fixture checks only the bearer.
  http.get(`${env.API_URL}/videos/:id/download`, ({ params, request }) => {
    const id = String(params.id);
    if (!request.headers.get("authorization")) {
      return HttpResponse.json(unauthorizedEnvelope(), { status: 401 });
    }
    if (id === MISSING_VIDEO_ID) return notFound();
    if (id === NOT_OWNED_VIDEO_ID) {
      return HttpResponse.json(
        errorEnvelope(403, "VIDEO_ACCESS_DENIED", "You do not own this video"),
        { status: 403 }
      );
    }
    if (isNotReadyVideo(id)) return notReady();
    return HttpResponse.json<PresignedUrl>(buildPresignedUrl(id, "downloads"));
  }),

  // POST /videos/{id}/views
  http.post(`${env.API_URL}/videos/:id/views`, ({ params }) => {
    const id = String(params.id);
    if (id === MISSING_VIDEO_ID) return notFound();
    if (isNotReadyVideo(id)) return notReady();
    return new HttpResponse(null, { status: 204 });
  }),

  // PUT /videos/{id}/reaction
  http.put(`${env.API_URL}/videos/:id/reaction`, async ({ params, request }) => {
    if (!request.headers.get("authorization")) {
      return HttpResponse.json(unauthorizedEnvelope(), { status: 401 });
    }
    const body = (await request.json()) as { value?: unknown } | null;
    const value = body?.value;
    if (value !== "like" && value !== "dislike") {
      return HttpResponse.json(validationEnvelope("value must be like or dislike"), {
        status: 400,
      });
    }
    const id = String(params.id);
    if (id === MISSING_VIDEO_ID) return notFound();
    if (isNotReadyVideo(id)) return notReady();
    const { like_count } = detailFor(id);
    return HttpResponse.json<ReactionState>({
      like_count: like_count + (value === "like" ? 1 : 0),
      my_reaction: value,
    });
  }),

  // DELETE /videos/{id}/reaction
  http.delete(`${env.API_URL}/videos/:id/reaction`, ({ params, request }) => {
    if (!request.headers.get("authorization")) {
      return HttpResponse.json(unauthorizedEnvelope(), { status: 401 });
    }
    const id = String(params.id);
    if (id === MISSING_VIDEO_ID) return notFound();
    if (isNotReadyVideo(id)) return notReady();
    return HttpResponse.json<ReactionState>({
      like_count: detailFor(id).like_count,
      my_reaction: null,
    });
  }),
];
