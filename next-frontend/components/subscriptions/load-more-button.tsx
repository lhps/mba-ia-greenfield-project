"use client"

import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"

type LoadMoreButtonProps = {
  label: string
  hasMore: boolean
  pending: boolean
  failed: boolean
  onLoadMore: () => void
}

// "Show more" control with spinner + busy state, and the inline "Couldn't load more" message.
function LoadMoreButton({ label, hasMore, pending, failed, onLoadMore }: LoadMoreButtonProps) {
  if (!hasMore) return null
  return (
    <div className="flex items-center gap-3">
      <Button
        variant="secondary"
        size="sm"
        disabled={pending}
        aria-busy={pending}
        data-loading={pending}
        onClick={onLoadMore}
      >
        {pending ? <Spinner size="sm" /> : null}
        {label}
      </Button>
      {failed ? (
        <p role="alert" className="text-caption text-destructive">
          Couldn&apos;t load more
        </p>
      ) : null}
    </div>
  )
}

export { LoadMoreButton }
