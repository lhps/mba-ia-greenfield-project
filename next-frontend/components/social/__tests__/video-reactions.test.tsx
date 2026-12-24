// @vitest-environment jsdom
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { VideoReactions } from "@/components/social/video-reactions"
import type { ReactionState } from "@/lib/api/contracts"
import { server } from "@/mocks/server"

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }))

const ENDPOINT = "/api/videos/abcDEF12345/reaction"

function renderReactions(initial: ReactionState, loginHref: string | null = null) {
  render(<VideoReactions publicId="abcDEF12345" initial={initial} loginHref={loginHref} />)
}

beforeEach(() => pushMock.mockClear())

describe("<VideoReactions />", () => {
  it("sets a like with PUT and ends with the server like_count", async () => {
    const user = userEvent.setup()
    let sent: unknown
    server.use(
      http.put(ENDPOINT, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json<ReactionState>({ like_count: 77, my_reaction: "like" })
      })
    )
    renderReactions({ like_count: 10, my_reaction: null })

    await user.click(screen.getByRole("button", { name: "Like" }))

    expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute("aria-pressed", "true")
    expect(await screen.findByText("77")).toBeInTheDocument()
    expect(sent).toEqual({ value: "like" })
  })

  it("switches from like to dislike with PUT dislike", async () => {
    const user = userEvent.setup()
    let sent: unknown
    server.use(
      http.put(ENDPOINT, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json<ReactionState>({ like_count: 9, my_reaction: "dislike" })
      })
    )
    renderReactions({ like_count: 10, my_reaction: "like" })

    await user.click(screen.getByRole("button", { name: "Dislike" }))

    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Dislike" })).toHaveAttribute("aria-pressed", "true")
    )
    expect(await screen.findByText("9")).toBeInTheDocument()
    expect(sent).toEqual({ value: "dislike" })
  })

  it("clears the current reaction with DELETE", async () => {
    const user = userEvent.setup()
    let deleted = false
    server.use(
      http.delete(ENDPOINT, () => {
        deleted = true
        return HttpResponse.json<ReactionState>({ like_count: 9, my_reaction: null })
      })
    )
    renderReactions({ like_count: 10, my_reaction: "like" })

    await user.click(screen.getByRole("button", { name: "Like" }))

    expect(await screen.findByText("9")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute("aria-pressed", "false")
    expect(deleted).toBe(true)
  })

  it("navigates to login on UNAUTHORIZED and reverts", async () => {
    const user = userEvent.setup()
    server.use(
      http.put(ENDPOINT, () =>
        HttpResponse.json(
          { statusCode: 401, error: "UNAUTHORIZED", message: "Login required", code: null },
          { status: 401 }
        )
      )
    )
    renderReactions({ like_count: 10, my_reaction: null })

    await user.click(screen.getByRole("button", { name: "Like" }))

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith(expect.stringMatching(/^\/login\?next=/)))
    expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute("aria-pressed", "false")
  })

  it("sends anonymous viewers to the login page without calling the BFF", async () => {
    const user = userEvent.setup()
    renderReactions({ like_count: 10, my_reaction: null }, "/login?next=%2Fwatch%2FabcDEF12345")

    await user.click(screen.getByRole("button", { name: "Like" }))

    expect(pushMock).toHaveBeenCalledWith("/login?next=%2Fwatch%2FabcDEF12345")
    expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute("aria-pressed", "false")
  })
})
