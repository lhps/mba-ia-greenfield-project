/**
 * BFF ↔ Components contracts barrel.
 *
 * This file is the **only** module in the project authorized to import `paths`
 * from `./types.gen`. Every Route Handler and every Component consumes BFF
 * shapes via named aliases exported from here — never by indexing `paths`
 * directly elsewhere.
 *
 * Two alias forms by convention:
 *
 * 1. **Pass-through alias** — BFF returns the upstream NestJS shape as-is.
 *    The alias indexes `paths` for the route's success-content type:
 *
 *      export type Video =
 *        paths["/videos/{id}"]["get"]["responses"][200]["content"]["application/json"];
 *
 * 2. **Reshape alias** — BFF projects a subset or composed shape. The alias
 *    name is named-only (does NOT index `paths`), making reshapes greppable
 *    against the wire shape:
 *
 *      export type VideoCard = Pick<Video, "id" | "title" | "thumbnailUrl">;
 *
 * Feature SIs append aliases here as endpoints are wired through the BFF.
 * The barrel starts empty by design.
 */
import type { paths } from "./types.gen";

// ─── Auth ─────────────────────────────────────────────────────────────────────

// Request bodies (fields are empty in the current openapi.json — will expand as the upstream spec grows)
export type RegisterDto =
  paths["/auth/register"]["post"]["requestBody"]["content"]["application/json"];

export type LoginDto =
  paths["/auth/login"]["post"]["requestBody"]["content"]["application/json"];

export type ForgotPasswordDto =
  paths["/auth/forgot-password"]["post"]["requestBody"]["content"]["application/json"];

export type RefreshTokenDto =
  paths["/auth/refresh"]["post"]["requestBody"]["content"]["application/json"];

// Upstream success response bodies
export type RegisterResponse =
  paths["/auth/register"]["post"]["responses"][201]["content"]["application/json"];

// LoginTokenPair: upstream 200 body — BFF reads it to seal into the iron-session cookie;
// tokens never cross to the browser (per phase-02-auth-frontend/TD-02).
export type LoginTokenPair =
  paths["/auth/login"]["post"]["responses"][200]["content"]["application/json"];

export type RefreshTokenPair =
  paths["/auth/refresh"]["post"]["responses"][200]["content"]["application/json"];

// Shared error envelope (all auth 4xx responses)
export type ApiErrorEnvelope =
  paths["/auth/register"]["post"]["responses"][400]["content"]["application/json"];

// ─── Videos (watch page) ──────────────────────────────────────────────────────

// Pass-through: VideoDetailDto (GET /videos/{id}), incl. view_count + channel { nickname, name }.
export type VideoDetail =
  paths["/videos/{id}"]["get"]["responses"][200]["content"]["application/json"];

// Pass-through: VideoSuggestionsDto (GET /videos/{id}/suggestions) — { items: PublicVideoDto[] }, max 12.
export type VideoSuggestions =
  paths["/videos/{id}/suggestions"]["get"]["responses"][200]["content"]["application/json"];

export type PublicVideo = VideoSuggestions["items"][number];

// Pass-through: PublicVideoPageDto (GET /videos, /videos/search, /me/subscriptions/videos) —
// { items: PublicVideoDto[], next_cursor }.
export type PublicVideoPage =
  paths["/videos"]["get"]["responses"][200]["content"]["application/json"];

// Pass-through: CategoryListResponseDto (GET /categories) — { items: CategoryResponseDto[] }, ordered by name.
export type CategoryList =
  paths["/categories"]["get"]["responses"][200]["content"]["application/json"];

export type Category = CategoryList["items"][number];

// Pass-through: PresignedUrlResponseDto (GET /videos/{id}/stream and /download) — { url, expires_at }.
export type PresignedUrl =
  paths["/videos/{id}/stream"]["get"]["responses"][200]["content"]["application/json"];

// ─── Channels ─────────────────────────────────────────────────────────────────

// Pass-through: ChannelProfileDto (GET /channels/me) — read by the login BFF to seal the session channelSlug.
export type ChannelProfile =
  paths["/channels/me"]["get"]["responses"][200]["content"]["application/json"];

// ─── Social: reactions ────────────────────────────────────────────────────────

// Request body for PUT /videos/{id}/reaction and PUT /comments/{id}/reaction — { value: "like" | "dislike" }.
export type SetReactionDto =
  paths["/videos/{id}/reaction"]["put"]["requestBody"]["content"]["application/json"];

// Pass-through: ReactionStateDto (PUT/DELETE reaction on a video or comment) — { like_count, my_reaction }.
export type ReactionState =
  paths["/videos/{id}/reaction"]["put"]["responses"][200]["content"]["application/json"];

export type ReactionValue = SetReactionDto["value"];

// ─── Social: comments ─────────────────────────────────────────────────────────

// Request body for POST /videos/{id}/comments — { body, parent_id? }.
export type CreateCommentDto =
  paths["/videos/{id}/comments"]["post"]["requestBody"]["content"]["application/json"];

// Pass-through: CommentDto (POST /videos/{id}/comments 201).
export type Comment =
  paths["/videos/{id}/comments"]["post"]["responses"][201]["content"]["application/json"];

// Pass-through: CommentPageDto (GET /videos/{id}/comments and /comments/{id}/replies) — { items, next_cursor }.
export type CommentPage =
  paths["/videos/{id}/comments"]["get"]["responses"][200]["content"]["application/json"];

// ─── Social: subscriptions ────────────────────────────────────────────────────

// Pass-through: SubscriptionStateDto (PUT/DELETE /channels/{nickname}/subscription) — { subscriber_count, is_subscribed }.
export type SubscriptionState =
  paths["/channels/{nickname}/subscription"]["put"]["responses"][200]["content"]["application/json"];

// Pass-through: SubscribedChannelPageDto (GET /me/subscriptions) — { items, next_cursor }.
export type SubscribedChannelPage =
  paths["/me/subscriptions"]["get"]["responses"][200]["content"]["application/json"];

export type SubscribedChannel = SubscribedChannelPage["items"][number];
