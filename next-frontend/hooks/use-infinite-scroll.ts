"use client"

import * as React from "react"

type InfiniteScrollOptions = {
  hasMore: boolean
  pending: boolean
  failed: boolean
  loadMore: () => void
  // Starts loading before the sentinel is actually on screen.
  rootMargin?: string
}

// Ref for a sentinel element below a list: when it becomes visible, `loadMore` runs — only while
// there are more pages, nothing is in flight and the last attempt did not fail (a failure waits
// for the manual "Show more" retry). The observer is disconnected on unmount and once the list
// ends (per phase-07-home-search-frontend/TD-07).
export function useInfiniteScroll<T extends Element = HTMLDivElement>({
  hasMore,
  pending,
  failed,
  loadMore,
  rootMargin = "400px 0px",
}: InfiniteScrollOptions) {
  const sentinelRef = React.useRef<T>(null)
  const loadMoreRef = React.useRef(loadMore)

  React.useEffect(() => {
    loadMoreRef.current = loadMore
  })

  const armed = hasMore && !pending && !failed

  React.useEffect(() => {
    const sentinel = sentinelRef.current
    if (!armed || !sentinel) return

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMoreRef.current()
      },
      { rootMargin }
    )
    observer.observe(sentinel)
    return () => observer.disconnect()
  }, [armed, rootMargin])

  return sentinelRef
}
