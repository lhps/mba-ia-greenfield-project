import "server-only"

import type { PublicVideoPage, SubscribedChannelPage } from "@/lib/api/contracts"
import { sessionAuthHeader } from "@/lib/api/forwarding"
import { upstream } from "@/lib/api/upstream"
import { getSession } from "@/lib/auth/session"

// Server-side first pages for /subscriptions — uncached, bearer (per phase-06-social-interactions-frontend/TD-04).
// null means the upstream answered 401: the page sends the viewer back to login.

async function authHeaders() {
  return sessionAuthHeader(await getSession())
}

export async function getFirstSubscriptionsPage(): Promise<SubscribedChannelPage | null> {
  const { data, error, response } = await upstream.GET("/me/subscriptions", {
    headers: await authHeaders(),
    cache: "no-store",
  })
  if (response.status === 401) return null
  if (error) throw new Error(`GET /me/subscriptions failed with ${response.status}`)
  return data
}

export async function getFirstFeedPage(): Promise<PublicVideoPage | null> {
  const { data, error, response } = await upstream.GET("/me/subscriptions/videos", {
    headers: await authHeaders(),
    cache: "no-store",
  })
  if (response.status === 401) return null
  if (error) throw new Error(`GET /me/subscriptions/videos failed with ${response.status}`)
  return data
}
