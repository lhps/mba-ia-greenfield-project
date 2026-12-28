"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { CommentForm } from "@/components/comments/comment-form"
import { readErrorCode } from "@/components/social/read-error-code"
import { ReactionButtons } from "@/components/social/reaction-buttons"
import { useReaction } from "@/components/social/use-reaction"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import type { Comment, CommentPage } from "@/lib/api/contracts"
import { formatRelativeDate } from "@/lib/format"

type CommentItemProps = {
  comment: Comment
  publicId: string
  viewerNickname: string | null
  loginHref: string | null
  // Header count delta for creates/deletes inside this item (+1 reply, −1 delete).
  onCountChange: (delta: number) => void
  // Drops this item from its list (deleted without replies, or gone upstream).
  onRemove: (id: string) => void
}

const textButton = "h-7 rounded-[var(--radius-full)] px-3 text-body-md text-muted-foreground hover:bg-muted"

// One comment (Figma 158:3862): author row, text, reactions, Reply (roots only), Delete (author only)
// and, for roots, the lazily loaded replies (per phase-06-social-interactions-frontend/TD-02 revision).
function CommentItem({
  comment: initialComment,
  publicId,
  viewerNickname,
  loginHref,
  onCountChange,
  onRemove,
}: CommentItemProps) {
  const router = useRouter()
  const [comment, setComment] = React.useState(initialComment)
  const [replying, setReplying] = React.useState(false)
  const [expanded, setExpanded] = React.useState(false)
  const [replies, setReplies] = React.useState<Comment[] | null>(null)
  const [repliesCursor, setRepliesCursor] = React.useState<string | null>(null)
  const [repliesError, setRepliesError] = React.useState<string | null>(null)
  const [loadingReplies, setLoadingReplies] = React.useState(false)
  const loadingRepliesRef = React.useRef(false)
  // Replies the viewer posted here. Kept apart from the fetched pages (oldest first) and shown
  // after them until a fetched page returns the same id, so nothing is lost or listed twice.
  const [localReplies, setLocalReplies] = React.useState<Comment[]>([])
  const [dialogOpen, setDialogOpen] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState<string | null>(null)
  const [deleting, setDeleting] = React.useState(false)

  const isRoot = comment.parent_id === null
  const fetchedIds = new Set((replies ?? []).map((r) => r.id))
  const shownReplies = [...(replies ?? []), ...localReplies.filter((r) => !fetchedIds.has(r.id))]
  const isAuthor = Boolean(viewerNickname && comment.author?.nickname === viewerNickname)

  const reaction = useReaction({
    initial: { like_count: comment.like_count, my_reaction: comment.my_reaction },
    endpoint: `/api/comments/${comment.id}/reaction`,
    loginHref,
    messages: {
      default: "Couldn't save your reaction — try again.",
      COMMENT_NOT_FOUND: "This comment is no longer available",
    },
    onGone: (code) => {
      if (code === "COMMENT_NOT_FOUND") onRemove(comment.id)
    },
  })

  async function loadReplies(cursor: string | null) {
    if (loadingRepliesRef.current) return
    loadingRepliesRef.current = true
    setLoadingReplies(true)
    setRepliesError(null)
    const query = cursor ? `?cursor=${encodeURIComponent(cursor)}` : ""
    try {
      const res = await fetch(`/api/comments/${comment.id}/replies${query}`)
      if (!res.ok) throw new Error(String(res.status))
      const page = (await res.json()) as CommentPage
      setReplies((current) => {
        const base = cursor ? (current ?? []) : []
        const seen = new Set(base.map((r) => r.id))
        return [...base, ...page.items.filter((r) => !seen.has(r.id))]
      })
      setRepliesCursor(page.next_cursor)
    } catch {
      setRepliesError("Couldn't load replies — try again.")
    } finally {
      loadingRepliesRef.current = false
      setLoadingReplies(false)
    }
  }

  function toggleReplies() {
    const next = !expanded
    setExpanded(next)
    if (next && replies === null) void loadReplies(null)
  }

  function replyCreated(reply: Comment) {
    setReplying(false)
    setComment((current) => ({ ...current, reply_count: current.reply_count + 1 }))
    setLocalReplies((current) => [...current, reply])
    setExpanded(true)
    // Never-opened thread: fetch its first page too, so the existing replies show up.
    if (replies === null) void loadReplies(null)
    onCountChange(1)
  }

  function removeReply(id: string) {
    setReplies((current) => current && current.filter((r) => r.id !== id))
    setLocalReplies((current) => current.filter((r) => r.id !== id))
    setComment((current) => ({ ...current, reply_count: Math.max(0, current.reply_count - 1) }))
  }

  async function confirmDelete(event: React.MouseEvent) {
    event.preventDefault() // keep the dialog open until the answer arrives
    setDeleting(true)
    setDeleteError(null)
    try {
      const res = await fetch(`/api/comments/${comment.id}`, { method: "DELETE" })
      if (res.ok) {
        setDialogOpen(false)
        onCountChange(-1)
        if (isRoot && comment.reply_count > 0) {
          setComment((current) => ({ ...current, deleted: true, body: null, author: null }))
        } else {
          onRemove(comment.id)
        }
        return
      }
      const code = await readErrorCode(res)
      if (code === "UNAUTHORIZED") {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)
      } else if (code === "COMMENT_NOT_FOUND") {
        setDialogOpen(false)
        onRemove(comment.id)
      } else if (code === "COMMENT_ACCESS_DENIED") {
        setDeleteError("You can only delete your own comments.")
      } else {
        setDeleteError("Couldn't delete the comment — try again.")
      }
    } catch {
      setDeleteError("Couldn't delete the comment — try again.")
    } finally {
      setDeleting(false)
    }
  }

  return (
    <li data-slot="comment-item" data-comment-id={comment.id} className="flex gap-4">
      <Avatar size="md" aria-hidden="true">
        <AvatarFallback>{comment.author?.name?.[0]?.toUpperCase()}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {comment.deleted ? (
          <p className="text-body-md text-muted-foreground">Comment deleted</p>
        ) : (
          <>
            <div className="flex items-center gap-4">
              <span className="text-body-md text-foreground">@{comment.author?.nickname}</span>
              <span className="text-caption text-muted-foreground">
                {formatRelativeDate(comment.created_at)}
              </span>
            </div>
            <p className="text-body-md whitespace-pre-wrap break-words text-foreground">
              {comment.body}
            </p>
            <div className="flex items-center gap-4">
              <ReactionButtons
                size="sm"
                likeCount={reaction.state.like_count}
                myReaction={reaction.state.my_reaction}
                onLike={reaction.onLike}
                onDislike={reaction.onDislike}
              />
              {isRoot ? (
                <button
                  type="button"
                  className={textButton}
                  onClick={() => (loginHref ? router.push(loginHref) : setReplying(true))}
                >
                  Reply
                </button>
              ) : null}
              {isAuthor ? (
                <AlertDialog
                  open={dialogOpen}
                  onOpenChange={(open) => {
                    setDialogOpen(open)
                    if (!open) setDeleteError(null)
                  }}
                >
                  <AlertDialogTrigger asChild>
                    <button type="button" className={textButton}>
                      Delete
                    </button>
                  </AlertDialogTrigger>
                  <AlertDialogContent>
                    <AlertDialogHeader>
                      <AlertDialogTitle>Delete comment?</AlertDialogTitle>
                      <AlertDialogDescription>
                        {comment.reply_count > 0
                          ? "The text is removed; replies stay under “Comment deleted”."
                          : "This can't be undone."}
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    {deleteError ? (
                      <p role="alert" className="text-caption text-destructive">
                        {deleteError}
                      </p>
                    ) : null}
                    <AlertDialogFooter>
                      <AlertDialogCancel>Cancel</AlertDialogCancel>
                      <AlertDialogAction
                        variant="destructive"
                        disabled={deleting}
                        onClick={confirmDelete}
                      >
                        Delete
                      </AlertDialogAction>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
              ) : null}
            </div>
            {reaction.error ? (
              <p role="alert" className="text-caption text-destructive">
                {reaction.error}
              </p>
            ) : null}
          </>
        )}

        {replying ? (
          <CommentForm
            publicId={publicId}
            parentId={comment.id}
            viewerNickname={viewerNickname}
            loginHref={loginHref}
            onCreated={replyCreated}
            onCancel={() => setReplying(false)}
          />
        ) : null}

        {isRoot && comment.reply_count > 0 ? (
          <div className="flex flex-col gap-3">
            <Button
              variant="link"
              className="self-start px-0"
              aria-expanded={expanded}
              onClick={toggleReplies}
            >
              {comment.reply_count === 1 ? "1 reply" : `${comment.reply_count} replies`}
            </Button>
            {repliesError ? (
              <p role="alert" className="text-caption text-destructive">
                {repliesError}
              </p>
            ) : null}
            {expanded && shownReplies.length > 0 ? (
              <ul className="flex flex-col gap-4" aria-label="Replies">
                {shownReplies.map((reply) => (
                  <CommentItem
                    key={reply.id}
                    comment={reply}
                    publicId={publicId}
                    viewerNickname={viewerNickname}
                    loginHref={loginHref}
                    onCountChange={onCountChange}
                    onRemove={removeReply}
                  />
                ))}
              </ul>
            ) : null}
            {expanded && repliesCursor ? (
              <Button
                variant="link"
                className="self-start px-0"
                disabled={loadingReplies}
                aria-busy={loadingReplies}
                onClick={() => void loadReplies(repliesCursor)}
              >
                Show more replies
              </Button>
            ) : null}
          </div>
        ) : null}
      </div>
    </li>
  )
}

export { CommentItem }
