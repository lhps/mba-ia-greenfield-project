"use client"

import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { ThumbDownIcon } from "@/components/icons/thumb-down-icon"
import { ThumbUpIcon } from "@/components/icons/thumb-up-icon"
import { formatCompactCount } from "@/lib/format"
import { cn } from "@/lib/utils"

type Reaction = "like" | "dislike"

const groupVariants = cva("inline-flex items-center", {
  variants: {
    size: {
      md: "rounded-[var(--radius-full)] border border-border bg-secondary text-secondary-foreground",
      sm: "gap-4 text-foreground",
    },
  },
  defaultVariants: { size: "md" },
})

const sideVariants = cva(
  [
    "inline-flex items-center outline-none transition-colors",
    "hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50",
    "disabled:pointer-events-none disabled:opacity-50",
    "aria-pressed:bg-accent aria-pressed:text-accent-foreground",
  ].join(" "),
  {
    variants: {
      size: {
        md: "gap-2 py-2 text-body-lg [&_svg]:size-6",
        sm: "gap-1 rounded-[var(--radius-full)] px-2 py-1 text-caption [&_svg]:size-4",
      },
      side: {
        like: "",
        dislike: "",
      },
    },
    compoundVariants: [
      { size: "md", side: "like", className: "rounded-l-[var(--radius-full)] pl-2.5 pr-4" },
      { size: "md", side: "dislike", className: "rounded-r-[var(--radius-full)] pl-1.5 pr-3" },
    ],
    defaultVariants: { size: "md" },
  }
)

type ReactionButtonsProps = {
  likeCount: number
  myReaction: Reaction | null
  onLike: () => void
  onDislike: () => void
  disabled?: boolean
  className?: string
} & VariantProps<typeof groupVariants>

// Like/dislike pill (Figma 152:2461 video, 158:3871/158:3877 comment). Presentational:
// state and I/O come from the caller. Only the like side shows a count — dislike counts are not public.
function ReactionButtons({
  likeCount,
  myReaction,
  onLike,
  onDislike,
  disabled = false,
  size = "md",
  className,
}: ReactionButtonsProps) {
  return (
    <div
      role="group"
      aria-label="Reactions"
      data-slot="reaction-buttons"
      data-size={size}
      className={cn(groupVariants({ size, className }))}
    >
      <button
        type="button"
        aria-label="Like"
        aria-pressed={myReaction === "like"}
        disabled={disabled}
        onClick={onLike}
        className={sideVariants({ size, side: "like" })}
      >
        <ThumbUpIcon />
        <span
          data-slot="like-count"
          className={cn(size === "sm" && "text-muted-foreground")}
        >
          {formatCompactCount(likeCount)}
        </span>
      </button>
      {size === "md" ? (
        <span aria-hidden="true" className="h-6 w-px bg-border" />
      ) : null}
      <button
        type="button"
        aria-label="Dislike"
        aria-pressed={myReaction === "dislike"}
        disabled={disabled}
        onClick={onDislike}
        className={sideVariants({ size, side: "dislike" })}
      >
        <ThumbDownIcon />
      </button>
    </div>
  )
}

export { ReactionButtons }
export type { Reaction, ReactionButtonsProps }
