import type { Metadata } from "next"
import { redirect } from "next/navigation"

import { SubscribedChannelsMore } from "@/components/subscriptions/subscribed-channels-more"
import { SubscriptionFeedMore } from "@/components/subscriptions/subscription-feed-more"
import { loginHref } from "@/lib/auth/login-href"
import { getSession } from "@/lib/auth/session"

import { getFirstFeedPage, getFirstSubscriptionsPage } from "./data"

export const metadata: Metadata = { title: "Subscriptions — StreamTube" }

const LOGIN = loginHref("/subscriptions")

// Protected RSC: page-level session guard, both first pages read server-side
// (per phase-06-social-interactions-frontend/TD-04).
export default async function SubscriptionsPage() {
  const session = await getSession()
  if (!session.isLoggedIn) redirect(LOGIN)

  const [channels, feed] = await Promise.all([getFirstSubscriptionsPage(), getFirstFeedPage()])
  if (!channels || !feed) redirect(LOGIN)

  return (
    <main className="flex w-full flex-1 flex-col gap-6 px-6 pt-6 pb-24">
      <h1 className="text-h1 text-foreground">Subscriptions</h1>
      <div className="flex flex-col gap-10 lg:flex-row lg:items-start">
        <SubscribedChannelsMore initial={channels} className="lg:w-60 lg:shrink-0" />
        {channels.items.length > 0 ? (
          <SubscriptionFeedMore initial={feed} className="min-w-0 flex-1" />
        ) : null}
      </div>
    </main>
  )
}
