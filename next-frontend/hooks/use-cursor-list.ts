"use client"

import * as React from "react"

import { readErrorCode } from "@/components/social/read-error-code"

type CursorPage<T> = { items: T[]; next_cursor: string | null }

type CursorListOptions<T> = {
  // First page, rendered server-side.
  initial: CursorPage<T>
  // Same-origin BFF list route (e.g. "/api/videos").
  endpoint: string
  // Extra query params sent with every next-page request (`q`, `category`, `limit`); undefined entries are skipped.
  params?: Record<string, string | number | undefined>
  // Called instead of marking the list failed when the BFF answers UNAUTHORIZED.
  onUnauthorized?: () => void
}

// Keyset list state shared by "Show more" and infinite scroll: appends the next BFF page, keeps
// loaded items on failure, and ignores calls while a request is in flight or without a cursor
// (per phase-07-home-search-frontend/TD-07).
export function useCursorList<T>({ initial, endpoint, params, onUnauthorized }: CursorListOptions<T>) {
  const [items, setItems] = React.useState(initial.items)
  const [cursor, setCursor] = React.useState(initial.next_cursor)
  const [pending, setPending] = React.useState(false)
  const [failed, setFailed] = React.useState(false)
  // Synchronous guard: two triggers in the same tick (e.g. sentinel + click) see stale `pending`.
  const inFlight = React.useRef(false)

  async function loadMore() {
    if (!cursor || inFlight.current) return
    inFlight.current = true
    setPending(true)
    setFailed(false)
    try {
      const search = new URLSearchParams()
      for (const [key, value] of Object.entries(params ?? {})) {
        if (value !== undefined) search.set(key, String(value))
      }
      search.set("cursor", cursor)
      const res = await fetch(`${endpoint}?${search.toString()}`).catch(() => null)
      if (!res?.ok) {
        if (onUnauthorized && (await readErrorCode(res)) === "UNAUTHORIZED") {
          onUnauthorized()
          return
        }
        setFailed(true)
        return
      }
      const page = (await res.json()) as CursorPage<T>
      setItems((current) => [...current, ...page.items])
      setCursor(page.next_cursor)
    } finally {
      inFlight.current = false
      setPending(false)
    }
  }

  return { items, hasMore: cursor !== null, pending, failed, loadMore }
}

export type { CursorPage }
