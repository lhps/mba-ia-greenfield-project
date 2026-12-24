// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { beforeEach, describe, expect, it, vi } from "vitest"

import {
  SubscribeButton,
  SubscriberCount,
  SubscriptionProvider,
} from "@/components/social/subscribe-button"
import type { SubscriptionState } from "@/lib/api/contracts"
import { server } from "@/mocks/server"

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }))

const ENDPOINT = "/api/channels/other_channel/subscription"

function renderSubscription(initial: SubscriptionState, loginHref: string | null = null) {
  return render(
    <SubscriptionProvider nickname="other_channel" initial={initial} loginHref={loginHref}>
      <SubscriberCount />
      <SubscribeButton />
    </SubscriptionProvider>
  )
}

// Holds the BFF answer until the test releases it.
function holdResponse() {
  let release!: (res: Response) => void
  const gate = new Promise<Response>((resolve) => {
    release = resolve
  })
  return { gate, release }
}

beforeEach(() => pushMock.mockClear())

describe("<SubscribeButton />", () => {
  it("flips to Subscribed and +1 before the answer, then shows the server count", async () => {
    const user = userEvent.setup()
    const { gate, release } = holdResponse()
    server.use(http.put(ENDPOINT, () => gate))
    renderSubscription({ is_subscribed: false, subscriber_count: 9880 })

    await user.click(screen.getByRole("button", { name: "Subscribe" }))

    expect(await screen.findByRole("button", { name: "Subscribed" })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
    expect(screen.getByText("9.88K subscribers")).toBeInTheDocument() // 9881 compacts the same
    release(HttpResponse.json<SubscriptionState>({ is_subscribed: true, subscriber_count: 12000 }))

    expect(await screen.findByText("12K subscribers")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Subscribed" })).toBeInTheDocument()
  })

  it("unsubscribes with DELETE and takes the server values", async () => {
    const user = userEvent.setup()
    server.use(
      http.delete(ENDPOINT, () =>
        HttpResponse.json<SubscriptionState>({ is_subscribed: false, subscriber_count: 41 })
      )
    )
    renderSubscription({ is_subscribed: true, subscriber_count: 43 })

    await user.click(screen.getByRole("button", { name: "Subscribed" }))

    expect(await screen.findByText("41 subscribers")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Subscribe" })).toBeInTheDocument()
  })

  it("reverts and shows an inline message when the channel is gone", async () => {
    const user = userEvent.setup()
    server.use(
      http.put(ENDPOINT, () =>
        HttpResponse.json(
          { statusCode: 404, error: "CHANNEL_NOT_FOUND", message: "Channel not found", code: null },
          { status: 404 }
        )
      )
    )
    renderSubscription({ is_subscribed: false, subscriber_count: 1 })

    await user.click(screen.getByRole("button", { name: "Subscribe" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("This channel is no longer available")
    expect(screen.getByRole("button", { name: "Subscribe" })).toBeInTheDocument()
    expect(screen.getByText("1 subscriber")).toBeInTheDocument()
  })

  it("navigates to login when the session expired mid-page", async () => {
    const user = userEvent.setup()
    server.use(
      http.put(ENDPOINT, () =>
        HttpResponse.json(
          { statusCode: 401, error: "UNAUTHORIZED", message: "Login required", code: null },
          { status: 401 }
        )
      )
    )
    renderSubscription({ is_subscribed: false, subscriber_count: 1 })

    await user.click(screen.getByRole("button", { name: "Subscribe" }))

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(expect.stringMatching(/^\/login\?next=/)))
  })

  it("renders a login link for anonymous viewers", () => {
    renderSubscription({ is_subscribed: false, subscriber_count: 5 }, "/login?next=%2Fwatch%2Fabc")

    expect(screen.getByRole("link", { name: "Subscribe" })).toHaveAttribute(
      "href",
      "/login?next=%2Fwatch%2Fabc"
    )
    expect(screen.getByText("5 subscribers")).toBeInTheDocument()
  })
})
