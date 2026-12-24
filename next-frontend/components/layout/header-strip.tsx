"use client"

import * as React from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"

import { BrandLogo } from "@/components/auth/brand-logo"
import { SessionContext } from "@/components/auth/session-provider"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

// Auth pages render their own centered brand; the strip stays out of them.
const AUTH_ROUTES = ["/login", "/signup", "/forgot-password", "/reset-password"]

function HeaderStrip({ className }: { className?: string }) {
  const pathname = usePathname()
  const { isLoggedIn } = React.useContext(SessionContext)

  if (AUTH_ROUTES.some((route) => pathname === route || pathname.startsWith(`${route}/`))) {
    return null
  }

  return (
    <header
      data-slot="header-strip"
      className={cn(
        "flex h-14 shrink-0 items-center justify-between border-b border-border bg-background px-6",
        className
      )}
    >
      <Link
        href="/"
        aria-label="StreamTube home"
        className="rounded-[var(--radius-2)] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <BrandLogo size="md" />
      </Link>
      {isLoggedIn ? (
        <nav aria-label="Main">
          <Button asChild variant="ghost" size="sm">
            <Link
              href="/subscriptions"
              aria-current={pathname === "/subscriptions" ? "page" : undefined}
            >
              Subscriptions
            </Link>
          </Button>
        </nav>
      ) : null}
    </header>
  )
}

export { HeaderStrip }
