"use client"

import { useRouter } from "next/navigation"

import { useCursorList, type CursorPage } from "@/hooks/use-cursor-list"

const LOGIN_HREF = "/login?next=%2Fsubscriptions"

// Keyset "Show more" state for the subscriptions page: the shared cursor list plus sending an
// expired session back to login (per phase-06-social-interactions-frontend/TD-04,
// phase-07-home-search/TD-06 revision).
export function useLoadMore<T>(initial: CursorPage<T>, endpoint: string) {
  const router = useRouter()
  return useCursorList({ initial, endpoint, onUnauthorized: () => router.push(LOGIN_HREF) })
}
