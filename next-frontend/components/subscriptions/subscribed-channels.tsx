import * as React from "react"
import Link from "next/link"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { initials } from "@/lib/initials"
import { cn } from "@/lib/utils"

type SubscribedChannelItem = {
  nickname: string
  name: string
}

type SubscribedChannelsProps = {
  items: SubscribedChannelItem[]
  // Slot for the "Show more channels" control (wired in SI-06.14b).
  footer?: React.ReactNode
  className?: string
}

// Channel list of the subscriptions page, extracted from the SideNav "Subscriptions" section (Figma 152:1588).
function SubscribedChannels({ items, footer, className }: SubscribedChannelsProps) {
  return (
    <section
      aria-labelledby="subscribed-channels-heading"
      data-slot="subscribed-channels"
      className={cn("flex flex-col gap-3.5", className)}
    >
      <h2 id="subscribed-channels-heading" className="text-h3 text-foreground">
        Channels
      </h2>
      {items.length === 0 ? (
        <p className="text-body-md text-muted-foreground">
          You&apos;re not subscribed to any channel yet
        </p>
      ) : (
        <ul className="flex flex-col gap-2">
          {items.map((channel) => (
            <li key={channel.nickname}>
              <Link
                href={`/channels/${channel.nickname}`}
                className="flex h-9.5 items-center gap-7 rounded-[var(--radius-2)] px-3.5 text-body-lg text-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                <Avatar size="sm" aria-hidden="true">
                  <AvatarFallback>{initials(channel.name)}</AvatarFallback>
                </Avatar>
                <span className="truncate">{channel.name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {footer}
      <hr className="border-border" />
    </section>
  )
}

export { SubscribedChannels }
export type { SubscribedChannelItem, SubscribedChannelsProps }
