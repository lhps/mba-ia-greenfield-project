"use client"

import { startTransition, useOptimistic, useState } from "react"

type UseOptimisticToggleOptions = {
  // Non-2xx answer (Response) or network failure (null); the shown value has already reverted.
  onError: (res: Response | null) => void
}

// Optimistic toggle for social mutations (per phase-06-social-interactions-frontend/TD-01):
// the shown value flips at once, the BFF's ReactionStateDto / SubscriptionStateDto replaces it
// on success, and the transition ending without a confirmed value reverts it on failure.
export function useOptimisticToggle<T>(initial: T, { onError }: UseOptimisticToggleOptions) {
  const [confirmed, setConfirmed] = useState(initial) // seeded from RSC props
  const [shown, setShown] = useOptimistic(confirmed)
  const toggle = (next: T, send: () => Promise<Response>) =>
    startTransition(async () => {
      setShown(next) // instant feedback
      const res = await send().catch(() => null) // BFF PUT / DELETE
      if (!res?.ok) return onError(res) // transition ends → reverts
      const server = (await res.json()) as T // ReactionStateDto | SubscriptionStateDto
      startTransition(() => setConfirmed(server)) // server values win
    })

  return { shown, toggle }
}
