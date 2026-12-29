import * as React from "react"

import { VideoGrid } from "@/components/video/video-grid"
import type { PublicVideo } from "@/lib/api/contracts"
import { cn } from "@/lib/utils"

type SearchResultsProps = {
  // Trimmed search term shown in the page heading.
  term: string
  // First page, read server-side by the page; next pages are wired in SI-07.15b.
  items: PublicVideo[]
  footer?: React.ReactNode
  className?: string
}

// Search results: page <h1> with the term above the shared grid (TD-04 revision).
function SearchResults({ term, items, footer, className }: SearchResultsProps) {
  return (
    <section
      aria-labelledby="search-results-heading"
      data-slot="search-results"
      className={cn("flex flex-col gap-6", className)}
    >
      <h1 id="search-results-heading" className="text-h2 text-foreground">
        Results for “{term}”
      </h1>
      <VideoGrid items={items} emptyMessage="No results" footer={footer} />
    </section>
  )
}

export { SearchResults }
export type { SearchResultsProps }
