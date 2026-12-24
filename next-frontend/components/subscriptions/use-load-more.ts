"use client"

import * as React from "react"
import { useRouter } from "next/navigation"

import { readErrorCode } from "@/components/social/read-error-code"

const LOGIN_HREF = "/login?next=%2Fsubscriptions"

type Page<T> = { items: T[]; next_cursor: string | null }

// Keyset "Show more" state for the subscriptions page: appends the next BFF page,
// keeps loaded items on failure and sends an expired session back to login
// (per phase-06-social-interactions-frontend/TD-04).
export function useLoadMore<T>(initial: Page<T>, endpoint: string) {
  const router = useRouter()
  const [items, setItems] = React.useState(initial.items)
  const [cursor, setCursor] = React.useState(initial.next_cursor)
  const [pending, setPending] = React.useState(false)
  const [failed, setFailed] = React.useState(false)

  async function loadMore() {
    if (!cursor || pending) return
    setPending(true)
    setFailed(false)
    try {
      const res = await fetch(`${endpoint}?cursor=${encodeURIComponent(cursor)}`).catch(() => null)
      if (!res?.ok) {
        if ((await readErrorCode(res)) === "UNAUTHORIZED") {
          router.push(LOGIN_HREF)
          return
        }
        setFailed(true)
        return
      }
      const page = (await res.json()) as Page<T>
      setItems((current) => [...current, ...page.items])
      setCursor(page.next_cursor)
    } finally {
      setPending(false)
    }
  }

  return { items, hasMore: cursor !== null, pending, failed, loadMore }
}
