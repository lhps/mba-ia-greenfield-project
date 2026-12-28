// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SubscriptionFeedMore } from "@/components/subscriptions/subscription-feed-more"
import type { ApiErrorEnvelope, PublicVideoPage } from "@/lib/api/contracts"
import { buildFeedPage, FEED_PAGE_2_CURSOR } from "@/mocks/factories/channels"
import { server } from "@/mocks/server"

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }))

const PAGE_1 = buildFeedPage(null)

function cards() {
  return within(screen.getByRole("list")).getAllByRole("link")
}

beforeEach(() => pushMock.mockClear())

describe("<SubscriptionFeedMore />", () => {
  it("renders grid cards linking to the watch page with views and duration", () => {
    render(<SubscriptionFeedMore initial={PAGE_1} />)

    const first = cards()[0]
    expect(first).toHaveAttribute("href", `/watch/${PAGE_1.items[0].public_id}`)
    expect(first).toHaveAttribute("data-variant", "grid")
    expect(within(first).getByText(/^500 views • /)).toBeInTheDocument()
    expect(within(first).getByText("1:45")).toBeInTheDocument()
    expect(within(first).getByText(PAGE_1.items[0].channel.name)).toBeInTheDocument()
    expect(within(cards()[1]).getByText(PAGE_1.items[1].channel.name)).toBeInTheDocument()
  })

  it("appends the next page with the cursor on Show more and then hides the button", async () => {
    const user = userEvent.setup()
    let seenCursor: string | null = null
    server.use(
      http.get("/api/me/subscriptions/videos", ({ request }) => {
        seenCursor = new URL(request.url).searchParams.get("cursor")
        return HttpResponse.json<PublicVideoPage>(buildFeedPage(seenCursor))
      })
    )
    render(<SubscriptionFeedMore initial={PAGE_1} />)
    expect(cards()).toHaveLength(8)

    await user.click(screen.getByRole("button", { name: "Show more" }))

    expect(await screen.findByRole("heading", { name: "Feed video 12" })).toBeInTheDocument()
    expect(seenCursor).toBe(FEED_PAGE_2_CURSOR)
    expect(cards()).toHaveLength(12)
    expect(screen.queryByRole("button", { name: "Show more" })).not.toBeInTheDocument()
  })

  it("navigates to login with next=/subscriptions on UNAUTHORIZED", async () => {
    const user = userEvent.setup()
    server.use(
      http.get("/api/me/subscriptions/videos", () =>
        HttpResponse.json<ApiErrorEnvelope>(
          { statusCode: 401, error: "UNAUTHORIZED", message: "Session expired", code: null },
          { status: 401 }
        )
      )
    )
    render(<SubscriptionFeedMore initial={PAGE_1} />)

    await user.click(screen.getByRole("button", { name: "Show more" }))

    await vi.waitFor(() => expect(pushMock).toHaveBeenCalledWith("/login?next=%2Fsubscriptions"))
    expect(cards()).toHaveLength(8)
  })

  it("keeps cards and shows Couldn't load more when the network fails", async () => {
    const user = userEvent.setup()
    server.use(http.get("/api/me/subscriptions/videos", () => HttpResponse.error()))
    render(<SubscriptionFeedMore initial={PAGE_1} />)

    await user.click(screen.getByRole("button", { name: "Show more" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load more")
    expect(cards()).toHaveLength(8)
  })

  it("shows No videos yet for an empty feed", () => {
    render(<SubscriptionFeedMore initial={{ items: [], next_cursor: null }} />)
    expect(screen.getByText("No videos yet")).toBeInTheDocument()
  })
})
