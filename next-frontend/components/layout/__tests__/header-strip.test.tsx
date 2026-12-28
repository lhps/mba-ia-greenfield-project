// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SessionProvider, type SessionState } from "@/components/auth/session-provider"

import { HeaderStrip } from "../header-strip"

const pathnameMock = vi.fn(() => "/")

vi.mock("next/navigation", () => ({
  usePathname: () => pathnameMock(),
}))

const signedIn: SessionState = {
  userId: "user-1",
  email: "viewer@example.com",
  channelSlug: "viewer",
  isLoggedIn: true,
}
const anonymous: SessionState = { userId: "", email: "", channelSlug: "", isLoggedIn: false }

function renderStrip(session: SessionState) {
  return render(
    <SessionProvider initialSession={session}>
      <HeaderStrip />
    </SessionProvider>
  )
}

describe("HeaderStrip", () => {
  beforeEach(() => pathnameMock.mockReturnValue("/"))

  it("links the logo to the home page", () => {
    renderStrip(anonymous)
    expect(screen.getByRole("link", { name: "StreamTube home" })).toHaveAttribute("href", "/")
  })

  it("shows the Subscriptions link for a signed-in session", () => {
    renderStrip(signedIn)
    expect(screen.getByRole("link", { name: "Subscriptions" })).toHaveAttribute(
      "href",
      "/subscriptions"
    )
  })

  it("hides the Subscriptions link for anonymous visitors", () => {
    renderStrip(anonymous)
    expect(screen.queryByRole("link", { name: "Subscriptions" })).not.toBeInTheDocument()
  })

  it("marks the Subscriptions link as current on /subscriptions", () => {
    pathnameMock.mockReturnValue("/subscriptions")
    renderStrip(signedIn)
    expect(screen.getByRole("link", { name: "Subscriptions" })).toHaveAttribute(
      "aria-current",
      "page"
    )
  })

  it("renders nothing on auth pages", () => {
    pathnameMock.mockReturnValue("/login")
    const { container } = renderStrip(signedIn)
    expect(container).toBeEmptyDOMElement()
  })
})
