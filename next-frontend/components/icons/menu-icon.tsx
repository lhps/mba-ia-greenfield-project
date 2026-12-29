import * as React from "react"

import { cn } from "@/lib/utils"

function MenuIcon({ className, ...props }: React.ComponentProps<"svg">) {
  return (
    <svg
      viewBox="0 0 40 34.4444"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      className={cn(className)}
      {...props}
    >
      <path
        d="M30 11.1111H10V10H30V11.1111ZM30 16.6667H10V17.7778H30V16.6667ZM30 23.3333H10V24.4444H30V23.3333Z"
        fill="currentColor"
      />
    </svg>
  )
}

export { MenuIcon }
