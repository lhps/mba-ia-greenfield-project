import * as React from "react"

import { VideoCard, type VideoCardProps } from "@/components/video/video-card"
import { cn } from "@/lib/utils"

type SubscriptionFeedProps = {
  items: Omit<VideoCardProps, "className" | "variant">[]
  // Slot for the "Show more" control (wired in SI-06.14b).
  footer?: React.ReactNode
  className?: string
}

// Feed grid of videos from followed channels (Figma 149:710), newest first.
// Cards use the VideoCard grid variant (Figma 149:650).
function SubscriptionFeed({ items, footer, className }: SubscriptionFeedProps) {
  return (
    <section
      aria-label="Subscription feed"
      data-slot="subscription-feed"
      className={cn("flex flex-col gap-6", className)}
    >
      {items.length === 0 ? (
        <p className="text-body-md text-muted-foreground">No videos yet</p>
      ) : (
        <ul className="grid grid-cols-[repeat(auto-fill,minmax(18rem,1fr))] gap-x-6 gap-y-10">
          {items.map((item) => (
            <li key={item.publicId}>
              <VideoCard {...item} variant="grid" />
            </li>
          ))}
        </ul>
      )}
      {footer}
    </section>
  )
}

export { SubscriptionFeed }
export type { SubscriptionFeedProps }
