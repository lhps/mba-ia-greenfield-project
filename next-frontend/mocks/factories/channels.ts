import type {
  PublicVideoPage,
  SubscribedChannel,
  SubscribedChannelPage,
} from "@/lib/api/contracts";
import { buildPublicVideo, FIXTURE_STORAGE_URL } from "@/mocks/factories/videos";

// Channel of the reserved "othervideo1" video — not owned by the logged-in fixture user.
export const OTHER_CHANNEL = {
  nickname: "other_channel",
  name: "Other Channel",
  subscriber_count: 9_880,
  is_subscribed: false,
};

// Opaque keyset cursors; any other cursor value → 400 VALIDATION_ERROR (malformed cursor).
export const CHANNELS_PAGE_2_CURSOR = "cursor-channels-page-2";
export const FEED_PAGE_2_CURSOR = "cursor-feed-page-2";

const baseSubscribedChannel: SubscribedChannel = {
  nickname: OTHER_CHANNEL.nickname,
  name: OTHER_CHANNEL.name,
  subscriber_count: OTHER_CHANNEL.subscriber_count,
  subscribed_at: "2026-11-30T12:00:00.000Z",
};

export const buildSubscribedChannel = (
  overrides: Partial<SubscribedChannel> = {}
): SubscribedChannel => ({ ...baseSubscribedChannel, ...overrides });

// Most recently subscribed first; page 1 = 6 channels, page 2 = 3 channels.
const subscribedChannels: SubscribedChannel[] = [
  buildSubscribedChannel(),
  ...Array.from({ length: 8 }, (_, i) => {
    const n = i + 2;
    return buildSubscribedChannel({
      nickname: `followed_${n}`,
      name: `Followed Channel ${n}`,
      subscriber_count: 100 * n,
      subscribed_at: new Date(Date.UTC(2026, 10, 30 - n, 12)).toISOString(),
    });
  }),
];

export const buildSubscribedChannelPage = (cursor: string | null): SubscribedChannelPage =>
  cursor === CHANNELS_PAGE_2_CURSOR
    ? { items: subscribedChannels.slice(6), next_cursor: null }
    : {
        items: subscribedChannels.slice(0, 6),
        next_cursor: CHANNELS_PAGE_2_CURSOR,
      };

// Newest first; page 1 = 8 videos, page 2 = 4 videos. The feed mixes channels: video n comes
// from the ((n − 1) mod 3)-th followed channel (feedvid0001 → other_channel).
const feedVideos = Array.from({ length: 12 }, (_, i) => {
  const n = i + 1;
  const id = `feedvid${n.toString().padStart(4, "0")}`;
  const { nickname, name } = subscribedChannels[i % 3];
  return buildPublicVideo({
    channel: { nickname, name },
    public_id: id,
    title: `Feed video ${n}`,
    thumbnail_url: `${FIXTURE_STORAGE_URL}/thumbnails/${id}.jpg`,
    duration_seconds: 60 + n * 45,
    published_at: new Date(Date.UTC(2026, 11, 13 - n, 12)).toISOString(),
    view_count: 500 * n,
  });
});

export const buildFeedPage = (cursor: string | null): PublicVideoPage =>
  cursor === FEED_PAGE_2_CURSOR
    ? { items: feedVideos.slice(8), next_cursor: null }
    : { items: feedVideos.slice(0, 8), next_cursor: FEED_PAGE_2_CURSOR };
