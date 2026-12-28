"use client"

import * as React from "react"

import { FilterListIcon } from "@/components/icons/filter-list-icon"
import { CommentForm } from "@/components/comments/comment-form"
import { CommentItem } from "@/components/comments/comment-item"
import { Button } from "@/components/ui/button"
import { Spinner } from "@/components/ui/spinner"
import type { Comment, CommentPage } from "@/lib/api/contracts"
import { formatCommentCount } from "@/lib/format"

type CommentListProps = {
  publicId: string
  initialPage: CommentPage
  commentCount: number
  viewerNickname: string | null
  loginHref: string | null
}

// Comments block under the video: header with the running count, root form, roots newest first
// and "Show more comments" (per phase-06-social-interactions-frontend/TD-01, TD-02).
function CommentList({
  publicId,
  initialPage,
  commentCount,
  viewerNickname,
  loginHref,
}: CommentListProps) {
  const [items, setItems] = React.useState<Comment[]>(initialPage.items)
  const [cursor, setCursor] = React.useState(initialPage.next_cursor)
  const [count, setCount] = React.useState(commentCount)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const changeCount = React.useCallback((delta: number) => {
    setCount((current) => Math.max(0, current + delta))
  }, [])
  const remove = React.useCallback((id: string) => {
    setItems((current) => current.filter((c) => c.id !== id))
  }, [])

  async function showMore() {
    if (!cursor) return
    setLoadingMore(true)
    setError(null)
    try {
      const res = await fetch(
        `/api/videos/${encodeURIComponent(publicId)}/comments?cursor=${encodeURIComponent(cursor)}`
      )
      if (!res.ok) throw new Error(String(res.status))
      const page = (await res.json()) as CommentPage
      setItems((current) => [...current, ...page.items])
      setCursor(page.next_cursor)
    } catch {
      setError("Couldn't load more comments — try again.")
    } finally {
      setLoadingMore(false)
    }
  }

  return (
    <section data-slot="comment-list" aria-label="Comments" className="flex flex-col gap-6">
      <div className="flex items-center gap-4">
        <h2 className="text-h2 text-foreground">{formatCommentCount(count)}</h2>
        <span className="flex items-center gap-2 text-body-lg text-foreground">
          <FilterListIcon className="size-4" />
          Sort by: Latest
        </span>
      </div>

      <CommentForm
        publicId={publicId}
        viewerNickname={viewerNickname}
        loginHref={loginHref}
        onCreated={(comment) => {
          setItems((current) => [comment, ...current])
          changeCount(1)
        }}
      />

      {items.length === 0 ? (
        <p className="text-body-md text-muted-foreground">No comments yet</p>
      ) : (
        <ul className="flex flex-col gap-6">
          {items.map((comment) => (
            <CommentItem
              key={comment.id}
              comment={comment}
              publicId={publicId}
              viewerNickname={viewerNickname}
              loginHref={loginHref}
              onCountChange={changeCount}
              onRemove={remove}
            />
          ))}
        </ul>
      )}

      {error ? (
        <p role="alert" className="text-caption text-destructive">
          {error}
        </p>
      ) : null}
      {cursor ? (
        <Button
          variant="secondary"
          className="self-start"
          disabled={loadingMore}
          data-loading={loadingMore}
          onClick={() => void showMore()}
        >
          {loadingMore ? <Spinner /> : null}
          Show more comments
        </Button>
      ) : null}
    </section>
  )
}

export { CommentList }
