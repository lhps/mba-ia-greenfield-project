"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { readErrorCode } from "@/components/social/read-error-code"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import type { Comment } from "@/lib/api/contracts"

export const COMMENT_MAX_LENGTH = 2000
const COUNTER_FROM = 1800

const ERROR_MESSAGES: Record<string, string> = {
  "429": "You're commenting too fast — try again in a moment.",
  COMMENT_NOT_FOUND: "This comment is no longer available",
  VIDEO_NOT_FOUND: "This video is no longer available",
}

type CommentFormProps = {
  publicId: string
  // Reply mode: the root comment id (one reply level).
  parentId?: string
  viewerNickname: string | null
  // Set for anonymous viewers (per phase-06-social-interactions-frontend/TD-03).
  loginHref: string | null
  onCreated: (comment: Comment) => void
  onCancel?: () => void
}

// Comment input row (Figma 158:3857). Server-confirmed write: the comment is handed to
// `onCreated` only after the 201; on error the body stays (per phase-06-social-interactions-frontend/TD-01).
function CommentForm({
  publicId,
  parentId,
  viewerNickname,
  loginHref,
  onCreated,
  onCancel,
}: CommentFormProps) {
  const router = useRouter()
  const [body, setBody] = React.useState("")
  const [focused, setFocused] = React.useState(Boolean(parentId))
  const [submitting, setSubmitting] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)

  const trimmed = body.trim()
  const valid = trimmed.length >= 1 && trimmed.length <= COMMENT_MAX_LENGTH
  const label = parentId ? "Add a reply" : "Add a comment"

  if (loginHref) {
    return (
      <div data-slot="comment-form" className="flex items-center gap-4">
        <Avatar size="md" aria-hidden="true">
          <AvatarFallback />
        </Avatar>
        <Link href={loginHref} className="text-body-lg text-link hover:underline">
          Sign in to comment
        </Link>
      </div>
    )
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!valid || submitting) return
    setSubmitting(true)
    setError(null)
    try {
      const res = await fetch(`/api/videos/${encodeURIComponent(publicId)}/comments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parentId ? { body: trimmed, parent_id: parentId } : { body: trimmed }),
      })
      if (res.ok) {
        onCreated((await res.json()) as Comment)
        setBody("")
        if (!parentId) setFocused(false)
        return
      }
      const code = await readErrorCode(res.clone())
      if (code === "UNAUTHORIZED") {
        router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)
        return
      }
      setError((code && ERROR_MESSAGES[code]) || "Couldn't post your comment — try again.")
    } catch {
      setError("Couldn't post your comment — try again.")
    } finally {
      setSubmitting(false)
    }
  }

  function cancel() {
    setBody("")
    setError(null)
    setFocused(false)
    onCancel?.()
  }

  return (
    <form data-slot="comment-form" onSubmit={submit} className="flex items-start gap-4">
      <Avatar size="md" aria-hidden="true">
        <AvatarFallback>{viewerNickname?.[0]?.toUpperCase()}</AvatarFallback>
      </Avatar>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Textarea
          variant="underline"
          aria-label={label}
          placeholder={parentId ? "Add a reply..." : "Add a comment..."}
          value={body}
          aria-invalid={error ? true : undefined}
          autoFocus={Boolean(parentId)}
          onFocus={() => setFocused(true)}
          onChange={(event) => setBody(event.target.value)}
        />
        {error ? (
          <p role="alert" className="text-caption text-destructive">
            {error}
          </p>
        ) : null}
        {focused ? (
          <div className="flex items-center justify-end gap-2">
            {trimmed.length >= COUNTER_FROM ? (
              <span
                data-slot="comment-counter"
                className={
                  trimmed.length > COMMENT_MAX_LENGTH
                    ? "mr-auto text-caption text-destructive"
                    : "mr-auto text-caption text-muted-foreground"
                }
              >
                {trimmed.length}/{COMMENT_MAX_LENGTH}
              </span>
            ) : null}
            <Button type="button" variant="ghost" onClick={cancel}>
              Cancel
            </Button>
            <Button type="submit" disabled={!valid || submitting}>
              {parentId ? "Reply" : "Comment"}
            </Button>
          </div>
        ) : null}
      </div>
    </form>
  )
}

export { CommentForm }
