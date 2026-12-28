"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"

import { readErrorCode } from "@/components/social/read-error-code"
import { useOptimisticToggle } from "@/components/social/use-optimistic-toggle"
import type { ReactionState, ReactionValue } from "@/lib/api/contracts"

type UseReactionOptions = {
  initial: ReactionState
  // BFF reaction route, e.g. `/api/videos/{id}/reaction` or `/api/comments/{id}/reaction`.
  endpoint: string
  // Set for anonymous viewers: clicks go to the login page (per phase-06-social-interactions-frontend/TD-03).
  loginHref: string | null
  // Inline message per error code; `default` covers everything else.
  messages: { default: string } & Partial<Record<string, string>>
  // Called when the target no longer exists (e.g. COMMENT_NOT_FOUND) after the message is set.
  onGone?: (code: string) => void
}

// Optimistic guess for a click: same side clears, other side switches (per TD-01).
function guess(state: ReactionState, clicked: ReactionValue): ReactionState {
  const next = state.my_reaction === clicked ? null : clicked
  const delta = (next === "like" ? 1 : 0) - (state.my_reaction === "like" ? 1 : 0)
  return { like_count: Math.max(0, state.like_count + delta), my_reaction: next }
}

// Like/dislike state over a BFF reaction route; shared by the video and comment reactions.
export function useReaction({ initial, endpoint, loginHref, messages, onGone }: UseReactionOptions) {
  const router = useRouter()
  const [error, setError] = useState<string | null>(null)
  const { shown, toggle } = useOptimisticToggle<ReactionState>(initial, {
    onError: (res) => {
      void readErrorCode(res).then((code) => {
        if (code === "UNAUTHORIZED") {
          router.push(loginHref ?? `/login?next=${encodeURIComponent(window.location.pathname)}`)
          return
        }
        setError((code && messages[code]) || messages.default)
        if (code) onGone?.(code)
      })
    },
  })

  const react = (clicked: ReactionValue) => {
    if (loginHref) {
      router.push(loginHref)
      return
    }
    setError(null)
    const next = guess(shown, clicked)
    toggle(next, () =>
      next.my_reaction
        ? fetch(endpoint, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ value: next.my_reaction }),
          })
        : fetch(endpoint, { method: "DELETE" })
    )
  }

  return {
    state: shown,
    error,
    onLike: () => react("like"),
    onDislike: () => react("dislike"),
  }
}
