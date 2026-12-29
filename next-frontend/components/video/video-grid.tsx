import * as React from "react"

import type { PublicVideo } from "@/lib/api/contracts"
import { formatDuration, formatRelativeDate, formatViews } from "@/lib/format"
import { cn } from "@/lib/utils"

import { VideoCard } from "./video-card"

type VideoGridProps = {
  items: PublicVideo[]
  // Shown centered in place of the grid when there are no items.
  emptyMessage: string
  // Slot below the grid: infinite-scroll sentinel, spinner or "Show more" retry.
  footer?: React.ReactNode
  className?: string
}

function metaLabel(viewCount: number, publishedAt: string) {
  const date = formatRelativeDate(publishedAt)
  return date ? `${formatViews(viewCount)} • ${date}` : formatViews(viewCount)
}

// Responsive grid of VideoCard grid variants (Figma 143:948), shared by Home and Search.
function VideoGrid({ items, emptyMessage, footer, className }: VideoGridProps) {
  return (
    <div data-slot="video-grid" className={cn("flex flex-col gap-6", className)}>
      {items.length === 0 ? (
        <p className="py-16 text-center text-body-md text-muted-foreground">
          {emptyMessage}
        </p>
      ) : (
        <ul className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
          {items.map((video) => (
            <li key={video.public_id}>
              <VideoCard
                variant="grid"
                publicId={video.public_id}
                title={video.title}
                thumbnailUrl={video.thumbnail_url}
                durationLabel={formatDuration(video.duration_seconds)}
                metaLabel={metaLabel(video.view_count, video.published_at)}
                channelName={video.channel.name}
              />
            </li>
          ))}
        </ul>
      )}
      {footer}
    </div>
  )
}

export { VideoGrid }
export type { VideoGridProps }
