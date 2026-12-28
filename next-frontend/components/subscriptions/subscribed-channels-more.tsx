"use client"

import type { SubscribedChannelPage } from "@/lib/api/contracts"

import { LoadMoreButton } from "./load-more-button"
import { SubscribedChannels } from "./subscribed-channels"
import { useLoadMore } from "./use-load-more"

// Channel list with "Show more channels" → GET /api/me/subscriptions?cursor=.
function SubscribedChannelsMore({
  initial,
  className,
}: {
  initial: SubscribedChannelPage
  className?: string
}) {
  const { items, hasMore, pending, failed, loadMore } = useLoadMore(
    initial,
    "/api/me/subscriptions"
  )
  return (
    <SubscribedChannels
      className={className}
      items={items.map(({ nickname, name }) => ({ nickname, name }))}
      footer={
        <LoadMoreButton
          label="Show more channels"
          hasMore={hasMore}
          pending={pending}
          failed={failed}
          onLoadMore={() => void loadMore()}
        />
      }
    />
  )
}

export { SubscribedChannelsMore }
