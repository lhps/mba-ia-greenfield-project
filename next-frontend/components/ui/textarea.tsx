import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"

import { cn } from "@/lib/utils"

const textareaVariants = cva(
  [
    "flex field-sizing-content w-full text-body-lg text-foreground transition-colors outline-none",
    "placeholder:text-muted-foreground",
    "disabled:cursor-not-allowed disabled:opacity-50",
  ].join(" "),
  {
    variants: {
      variant: {
        default: [
          "min-h-16 rounded-[var(--radius-1)] border border-border bg-input-background px-4 py-2",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50",
          "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
        ].join(" "),
        // Bottom-border-only field (Figma "Comment input" 158:3860).
        underline: [
          "min-h-8 resize-none border-b border-input bg-transparent py-1",
          "focus-visible:border-foreground",
          "aria-invalid:border-destructive",
        ].join(" "),
      },
    },
    defaultVariants: { variant: "default" },
  }
)

function Textarea({
  className,
  variant = "default",
  ...props
}: React.ComponentProps<"textarea"> & VariantProps<typeof textareaVariants>) {
  return (
    <textarea
      data-slot="textarea"
      data-variant={variant}
      className={cn(textareaVariants({ variant, className }))}
      {...props}
    />
  )
}

export { Textarea, textareaVariants }
