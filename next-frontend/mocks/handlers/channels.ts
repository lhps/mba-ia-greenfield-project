import { http, HttpResponse } from "msw";

import type {
  ChannelProfile,
  PublicVideoPage,
  SubscribedChannelPage,
  SubscriptionState,
} from "@/lib/api/contracts";
import { env } from "@/lib/env";
import {
  buildFeedPage,
  buildSubscribedChannelPage,
  CHANNELS_PAGE_2_CURSOR,
  FEED_PAGE_2_CURSOR,
  OTHER_CHANNEL,
} from "@/mocks/factories/channels";
import { errorEnvelope, unauthorizedEnvelope, validationEnvelope } from "@/mocks/factories/errors";
import { FIXTURE_CHANNEL } from "@/mocks/factories/videos";
import { NO_SUBS_ACCESS_TOKEN } from "@/mocks/handlers/auth";
import { MISSING_CHANNEL_NICKNAME } from "@/mocks/handlers/videos";

// The logged-in fixture user owns the "pixel_point" channel — the same channel as the
// default video fixture, so E2E logins see the owner-only Download button.
const channelProfile: ChannelProfile = {
  nickname: FIXTURE_CHANNEL.nickname,
  name: FIXTURE_CHANNEL.name,
  description: null,
  nickname_changed_at: null,
  next_nickname_change_at: null,
  created_at: "2026-10-01T09:00:00.000Z",
};

const unauthorized = () => HttpResponse.json(unauthorizedEnvelope(), { status: 401 });

const channelNotFound = () =>
  HttpResponse.json(errorEnvelope(404, "CHANNEL_NOT_FOUND", "Channel not found"), { status: 404 });

const invalidCursor = () =>
  HttpResponse.json(validationEnvelope("Pagination cursor is invalid"), { status: 400 });

// Subscriber count before the caller's subscription (other_channel uses its watch-page value).
const baseSubscriberCount = (nickname: string) =>
  nickname === OTHER_CHANNEL.nickname ? OTHER_CHANNEL.subscriber_count : 100;

// Returns the cursor, null for the first page, or undefined when it is not `valid`.
function readCursor(request: Request, valid: string): string | null | undefined {
  const cursor = new URL(request.url).searchParams.get("cursor");
  if (cursor === null || cursor === "") return null;
  return cursor === valid ? cursor : undefined;
}

const isNoSubsUser = (request: Request) =>
  request.headers.get("authorization") === `Bearer ${NO_SUBS_ACCESS_TOKEN}`;

export const handlers = [
  // GET /channels/me
  http.get(`${env.API_URL}/channels/me`, ({ request }) => {
    if (!request.headers.get("authorization")) {
      return HttpResponse.json(
        { statusCode: 401, error: "UNAUTHORIZED", message: "Missing or invalid access token", code: null },
        { status: 401 }
      );
    }
    return HttpResponse.json<ChannelProfile>(channelProfile);
  }),

  // PUT /channels/{nickname}/subscription
  http.put(`${env.API_URL}/channels/:nickname/subscription`, ({ params, request }) => {
    if (!request.headers.get("authorization")) return unauthorized();
    const nickname = String(params.nickname);
    if (nickname === MISSING_CHANNEL_NICKNAME) return channelNotFound();
    if (nickname === FIXTURE_CHANNEL.nickname) {
      return HttpResponse.json(
        errorEnvelope(409, "SELF_SUBSCRIPTION_NOT_ALLOWED", "You cannot subscribe to your own channel"),
        { status: 409 }
      );
    }
    return HttpResponse.json<SubscriptionState>({
      subscriber_count: baseSubscriberCount(nickname) + 1,
      is_subscribed: true,
    });
  }),

  // DELETE /channels/{nickname}/subscription
  http.delete(`${env.API_URL}/channels/:nickname/subscription`, ({ params, request }) => {
    if (!request.headers.get("authorization")) return unauthorized();
    const nickname = String(params.nickname);
    if (nickname === MISSING_CHANNEL_NICKNAME) return channelNotFound();
    return HttpResponse.json<SubscriptionState>({
      subscriber_count: baseSubscriberCount(nickname),
      is_subscribed: false,
    });
  }),

  // GET /me/subscriptions — most recently subscribed first.
  http.get(`${env.API_URL}/me/subscriptions`, ({ request }) => {
    if (!request.headers.get("authorization")) return unauthorized();
    const cursor = readCursor(request, CHANNELS_PAGE_2_CURSOR);
    if (cursor === undefined) return invalidCursor();
    if (isNoSubsUser(request)) {
      return HttpResponse.json<SubscribedChannelPage>({ items: [], next_cursor: null });
    }
    return HttpResponse.json<SubscribedChannelPage>(buildSubscribedChannelPage(cursor));
  }),

  // GET /me/subscriptions/videos — feed, newest first.
  http.get(`${env.API_URL}/me/subscriptions/videos`, ({ request }) => {
    if (!request.headers.get("authorization")) return unauthorized();
    const cursor = readCursor(request, FEED_PAGE_2_CURSOR);
    if (cursor === undefined) return invalidCursor();
    if (isNoSubsUser(request)) {
      return HttpResponse.json<PublicVideoPage>({ items: [], next_cursor: null });
    }
    return HttpResponse.json<PublicVideoPage>(buildFeedPage(cursor));
  }),
];
