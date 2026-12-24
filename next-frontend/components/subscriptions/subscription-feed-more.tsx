"use client"

import type { PublicVideoPage } from "@/lib/api/contracts"
import { formatDuration, formatRelativeDate, formatViews } from "@/lib/format"

import { LoadMoreButton } from "./load-more-button"
import { SubscriptionFeed } from "./subscription-feed"
import { useLoadMore } from "./use-load-more"

function metaLabel(viewCount: number, publishedAt: string) {
  const date = formatRelativeDate(publishedAt)
  return date ? `${formatViews(viewCount)} • ${date}` : formatViews(viewCount)
}

// Feed grid with "Show more" → GET /api/me/subscriptions/videos?cursor=.
// PublicVideoDto carries no channel, so cards render without the channel row (known gap).
function SubscriptionFeedMore({
  initial,
  className,
}: {
  initial: PublicVideoPage
  className?: string
}) {
  const { items, hasMore, pending, failed, loadMore } = useLoadMore(
    initial,
    "/api/me/subscriptions/videos"
  )
  return (
    <SubscriptionFeed
      className={className}
      items={items.map((video) => ({
        publicId: video.public_id,
        title: video.title,
        thumbnailUrl: video.thumbnail_url,
        durationLabel: formatDuration(video.duration_seconds),
        metaLabel: metaLabel(video.view_count, video.published_at),
      }))}
      footer={
        <LoadMoreButton
          label="Show more"
          hasMore={hasMore}
          pending={pending}
          failed={failed}
          onLoadMore={() => void loadMore()}
        />
      }
    />
  )
}

export { SubscriptionFeedMore }
