"use client"

import * as React from "react"
import Link from "next/link"
import { useRouter } from "next/navigation"

import { readErrorCode } from "@/components/social/read-error-code"
import { useOptimisticToggle } from "@/components/social/use-optimistic-toggle"
import { Button } from "@/components/ui/button"
import type { SubscriptionState } from "@/lib/api/contracts"
import { formatSubscribers } from "@/lib/format"

type SubscriptionContextValue = {
  state: SubscriptionState
  error: string | null
  loginHref: string | null
  toggle: () => void
}

const SubscriptionContext = React.createContext<SubscriptionContextValue | null>(null)

function useSubscription() {
  const value = React.useContext(SubscriptionContext)
  if (!value) throw new Error("Subscription components must be used inside <SubscriptionProvider>")
  return value
}

type SubscriptionProviderProps = {
  nickname: string
  initial: SubscriptionState
  // Set for anonymous viewers (per phase-06-social-interactions-frontend/TD-03).
  loginHref: string | null
  children: React.ReactNode
}

// Shares the optimistic subscription between the count label and the button, which sit in
// different spots of the author block (per phase-06-social-interactions-frontend/TD-01).
function SubscriptionProvider({ nickname, initial, loginHref, children }: SubscriptionProviderProps) {
  const router = useRouter()
  const [error, setError] = React.useState<string | null>(null)
  const { shown, toggle } = useOptimisticToggle<SubscriptionState>(initial, {
    onError: (res) => {
      void readErrorCode(res).then((code) => {
        if (code === "UNAUTHORIZED") {
          router.push(`/login?next=${encodeURIComponent(window.location.pathname)}`)
          return
        }
        setError(
          code === "CHANNEL_NOT_FOUND"
            ? "This channel is no longer available"
            : "Couldn't update your subscription — try again."
        )
      })
    },
  })

  const value: SubscriptionContextValue = {
    state: shown,
    error,
    loginHref,
    toggle: () => {
      setError(null)
      const subscribe = !shown.is_subscribed
      const endpoint = `/api/channels/${encodeURIComponent(nickname)}/subscription`
      toggle(
        {
          is_subscribed: subscribe,
          subscriber_count: Math.max(0, shown.subscriber_count + (subscribe ? 1 : -1)),
        },
        () => fetch(endpoint, { method: subscribe ? "PUT" : "DELETE" })
      )
    },
  }

  return <SubscriptionContext.Provider value={value}>{children}</SubscriptionContext.Provider>
}

// "9.88K subscribers" (Figma 152:2454).
function SubscriberCount() {
  const { state } = useSubscription()
  return (
    <p data-slot="subscriber-count" className="text-body-md text-muted-foreground">
      {formatSubscribers(state.subscriber_count)}
    </p>
  )
}

// Subscribe / Subscribed toggle (Figma 156:3972; "Subscribed" derived as the secondary variant).
function SubscribeButton() {
  const { state, error, loginHref, toggle } = useSubscription()

  return (
    <div className="flex items-center gap-2">
      {loginHref ? (
        <Button asChild>
          <Link href={loginHref}>Subscribe</Link>
        </Button>
      ) : (
        <Button
          variant={state.is_subscribed ? "secondary" : "default"}
          aria-pressed={state.is_subscribed}
          onClick={toggle}
        >
          {state.is_subscribed ? "Subscribed" : "Subscribe"}
        </Button>
      )}
      {error ? (
        <p role="alert" className="text-caption text-destructive">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export { SubscribeButton, SubscriberCount, SubscriptionProvider }
