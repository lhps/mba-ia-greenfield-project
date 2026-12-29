import * as React from "react"

import { VideoGrid } from "@/components/video/video-grid"
import type { PublicVideo } from "@/lib/api/contracts"

type HomeFeedProps = {
  // First page, read server-side by the page; next pages are wired in SI-07.14b.
  items: PublicVideo[]
  footer?: React.ReactNode
  className?: string
}

// Home grid of the newest public videos (optionally filtered by the URL category).
function HomeFeed({ items, footer, className }: HomeFeedProps) {
  return (
    <section aria-label="Videos" data-slot="home-feed" className={className}>
      <VideoGrid items={items} emptyMessage="No videos yet" footer={footer} />
    </section>
  )
}

export { HomeFeed }
export type { HomeFeedProps }
