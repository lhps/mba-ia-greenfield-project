// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { SubscribedChannelsMore } from "@/components/subscriptions/subscribed-channels-more"
import type { ApiErrorEnvelope, SubscribedChannelPage } from "@/lib/api/contracts"
import { buildSubscribedChannelPage, CHANNELS_PAGE_2_CURSOR } from "@/mocks/factories/channels"
import { server } from "@/mocks/server"

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }))

const PAGE_1 = buildSubscribedChannelPage(null)

function deferred() {
  let resolve!: () => void
  const promise = new Promise<void>((r) => (resolve = r))
  return { promise, resolve }
}

function rows() {
  return within(screen.getByRole("list")).getAllByRole("link")
}

beforeEach(() => pushMock.mockClear())

describe("<SubscribedChannelsMore />", () => {
  it("appends the next page with the cursor and hides the button without next_cursor", async () => {
    const user = userEvent.setup()
    let seenCursor: string | null = null
    server.use(
      http.get("/api/me/subscriptions", ({ request }) => {
        seenCursor = new URL(request.url).searchParams.get("cursor")
        return HttpResponse.json<SubscribedChannelPage>(buildSubscribedChannelPage(seenCursor))
      })
    )
    render(<SubscribedChannelsMore initial={PAGE_1} />)
    expect(rows()).toHaveLength(6)

    await user.click(screen.getByRole("button", { name: "Show more channels" }))

    expect(await screen.findByRole("link", { name: /Followed Channel 9/ })).toBeInTheDocument()
    expect(seenCursor).toBe(CHANNELS_PAGE_2_CURSOR)
    expect(rows()).toHaveLength(9)
    expect(screen.queryByRole("button", { name: "Show more channels" })).not.toBeInTheDocument()
  })

  it("shows a busy spinner while the next page is pending", async () => {
    const user = userEvent.setup()
    const gate = deferred()
    server.use(
      http.get("/api/me/subscriptions", async () => {
        await gate.promise
        return HttpResponse.json<SubscribedChannelPage>(
          buildSubscribedChannelPage(CHANNELS_PAGE_2_CURSOR)
        )
      })
    )
    render(<SubscribedChannelsMore initial={PAGE_1} />)

    await user.click(screen.getByRole("button", { name: "Show more channels" }))

    const button = screen.getByRole("button", { name: /Show more channels/ })
    expect(button).toHaveAttribute("aria-busy", "true")
    expect(button).toBeDisabled()
    expect(within(button).getByRole("status")).toBeInTheDocument()
    gate.resolve()
    expect(await screen.findByRole("link", { name: /Followed Channel 9/ })).toBeInTheDocument()
  })

  it("renders no button when the first page has no next_cursor", () => {
    render(<SubscribedChannelsMore initial={{ items: PAGE_1.items, next_cursor: null }} />)
    expect(screen.queryByRole("button", { name: "Show more channels" })).not.toBeInTheDocument()
  })

  it("keeps loaded rows and shows Couldn't load more on failure", async () => {
    const user = userEvent.setup()
    server.use(
      http.get("/api/me/subscriptions", () =>
        HttpResponse.json<ApiErrorEnvelope>(
          { statusCode: 400, error: "VALIDATION_ERROR", message: "Invalid cursor", code: null },
          { status: 400 }
        )
      )
    )
    render(<SubscribedChannelsMore initial={PAGE_1} />)

    await user.click(screen.getByRole("button", { name: "Show more channels" }))

    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load more")
    expect(rows()).toHaveLength(6)
    expect(screen.getByRole("button", { name: "Show more channels" })).toBeEnabled()
    expect(pushMock).not.toHaveBeenCalled()
  })
})
