"use client"

import { ReactionButtons } from "@/components/social/reaction-buttons"
import { useReaction } from "@/components/social/use-reaction"
import type { ReactionState } from "@/lib/api/contracts"

type VideoReactionsProps = {
  publicId: string
  initial: ReactionState
  loginHref: string | null
}

// Like/dislike pill of the watch page (Figma 152:2461), wired to /api/videos/[id]/reaction.
function VideoReactions({ publicId, initial, loginHref }: VideoReactionsProps) {
  const { state, error, onLike, onDislike } = useReaction({
    initial,
    endpoint: `/api/videos/${encodeURIComponent(publicId)}/reaction`,
    loginHref,
    messages: {
      default: "Couldn't save your reaction — try again.",
      VIDEO_NOT_FOUND: "This video is no longer available",
    },
  })

  return (
    <div className="flex items-center gap-2">
      <ReactionButtons
        likeCount={state.like_count}
        myReaction={state.my_reaction}
        onLike={onLike}
        onDislike={onDislike}
      />
      {error ? (
        <p role="alert" className="text-caption text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export { VideoReactions }
