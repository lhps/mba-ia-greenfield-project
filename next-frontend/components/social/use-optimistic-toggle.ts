"use client"

import { startTransition, useOptimistic, useRef, useState } from "react"

type UseOptimisticToggleOptions = {
  // Non-2xx answer (Response) or network failure (null); the shown value has already reverted.
  onError: (res: Response | null) => void
}

// Optimistic toggle for social mutations (per phase-06-social-interactions-frontend/TD-01):
// the shown value flips at once, the BFF's ReactionStateDto / SubscriptionStateDto replaces it
// on success, and the transition ending without a confirmed value reverts it on failure.
// One request at a time: clicks while one is in flight are ignored, so responses can never
// land out of order and leave the shown value different from what the server stored.
export function useOptimisticToggle<T>(initial: T, { onError }: UseOptimisticToggleOptions) {
  const [confirmed, setConfirmed] = useState(initial) // seeded from RSC props
  const [shown, setShown] = useOptimistic(confirmed)
  const inFlight = useRef(false)
  const toggle = (next: T, send: () => Promise<Response>) => {
    if (inFlight.current) return
    inFlight.current = true
    startTransition(async () => {
      try {
        setShown(next) // instant feedback
        const res = await send().catch(() => null) // BFF PUT / DELETE
        if (!res?.ok) return onError(res) // transition ends → reverts
        const server = (await res.json()) as T // ReactionStateDto | SubscriptionStateDto
        startTransition(() => setConfirmed(server)) // server values win
      } finally {
        inFlight.current = false
      }
    })
  }

  return { shown, toggle }
}
