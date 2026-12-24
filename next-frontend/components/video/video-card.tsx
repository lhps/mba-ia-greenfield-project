import Image from "next/image"
import Link from "next/link"

import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { initials } from "@/lib/initials"
import { cn } from "@/lib/utils"

type VideoCardProps = {
  publicId: string
  title: string
  thumbnailUrl: string | null
  durationLabel: string
  metaLabel: string
  // "list" (default): horizontal card of the watch-page sidebar (Figma 158:3729).
  // "grid": vertical card of the feed grids (Figma VideoCard Layout=default, 149:650).
  variant?: "list" | "grid"
  // Grid only: channel name + 40px initials avatar. Omitted → compact card without the channel row.
  channelName?: string
  className?: string
}

function DurationBadge({ label }: { label: string }) {
  if (!label) return null
  return (
    <span className="absolute right-1 bottom-1 rounded-[var(--radius-1)] bg-background px-1 text-caption text-foreground">
      {label}
    </span>
  )
}

// Display strings (duration, views • date) are formatted by the caller.
function VideoCard({
  publicId,
  title,
  thumbnailUrl,
  durationLabel,
  metaLabel,
  variant = "list",
  channelName,
  className,
}: VideoCardProps) {
  const isGrid = variant === "grid"

  return (
    <Link
      href={`/watch/${publicId}`}
      data-slot="video-card"
      data-variant={variant}
      className={cn(
        "group flex rounded-[var(--radius-2)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
        isGrid ? "flex-col gap-4" : "gap-2.5",
        className
      )}
    >
      <div
        className={cn(
          "relative aspect-video overflow-hidden bg-muted",
          isGrid ? "w-full rounded-[var(--radius-4)]" : "min-w-0 flex-1 rounded-[var(--radius-2)]"
        )}
      >
        {thumbnailUrl ? (
          <Image
            src={thumbnailUrl}
            alt=""
            fill
            sizes={isGrid ? "(min-width: 768px) 25vw, 100vw" : "170px"}
            unoptimized
            className="object-cover"
          />
        ) : null}
        <DurationBadge label={durationLabel} />
      </div>
      {isGrid ? (
        <div className="flex items-start gap-3.5">
          {channelName ? (
            <Avatar size="md" aria-hidden="true">
              <AvatarFallback>{initials(channelName)}</AvatarFallback>
            </Avatar>
          ) : null}
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <h3 className="line-clamp-2 text-body-lg text-foreground">{title}</h3>
            <div className="flex flex-col gap-0.5 text-body-lg text-muted-foreground">
              {channelName ? <p className="truncate">{channelName}</p> : null}
              <p>{metaLabel}</p>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex w-45 shrink-0 flex-col gap-1">
          <h3 className="line-clamp-2 text-body-md text-foreground">{title}</h3>
          <p className="text-body-md text-muted-foreground">{metaLabel}</p>
        </div>
      )}
    </Link>
  )
}

export { VideoCard }
export type { VideoCardProps }
