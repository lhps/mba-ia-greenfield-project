import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const spinnerVariants = cva(
  [
    "inline-block shrink-0 rounded-[var(--radius-full)]",
    "border-current border-t-transparent text-current",
    "animate-spin motion-reduce:animate-none",
  ].join(" "),
  {
    variants: {
      size: {
        sm: "size-4 border-2",
        md: "size-6 border-2",
        lg: "size-8 border-3",
      },
    },
    defaultVariants: {
      size: "md",
    },
  }
)

function Spinner({
  className,
  size = "md",
  "aria-label": ariaLabel = "Loading",
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof spinnerVariants>) {
  return (
    <span
      role="status"
      aria-label={ariaLabel}
      data-slot="spinner"
      data-size={size}
      className={cn(spinnerVariants({ size, className }))}
      {...props}
    />
  )
}

export { Spinner, spinnerVariants }
