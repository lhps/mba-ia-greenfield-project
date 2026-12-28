// @vitest-environment jsdom
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CommentList } from "@/components/comments/comment-list"
import type { CommentPage } from "@/lib/api/contracts"
import { buildComment, FIXTURE_COMMENT_AUTHOR } from "@/mocks/factories/comments"
import { server } from "@/mocks/server"

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }))

const OTHER = { nickname: "other_viewer", name: "Other Viewer" }

function renderList(initialPage: CommentPage, commentCount: number) {
  render(
    <CommentList
      publicId="abcDEF12345"
      initialPage={initialPage}
      commentCount={commentCount}
      viewerNickname={FIXTURE_COMMENT_AUTHOR.nickname}
      loginHref={null}
    />
  )
}

beforeEach(() => pushMock.mockClear())

describe("<CommentList />", () => {
  it("shows the empty state and the full-number header", () => {
    renderList({ items: [], next_cursor: null }, 0)

    expect(screen.getByRole("heading", { name: "0 Comments" })).toBeInTheDocument()
    expect(screen.getByText("No comments yet")).toBeInTheDocument()
  })

  it("prepends a posted root after the 201 and adds 1 to the header", async () => {
    const user = userEvent.setup()
    server.use(
      http.post("/api/videos/abcDEF12345/comments", () =>
        HttpResponse.json(
          buildComment({ id: "c-new", body: "Brand new", author: FIXTURE_COMMENT_AUTHOR }),
          { status: 201 }
        )
      )
    )
    renderList({ items: [buildComment({ id: "c-old", body: "Older", author: OTHER })], next_cursor: null }, 4256)

    await user.type(screen.getByRole("textbox", { name: "Add a comment" }), "Brand new")
    await user.click(screen.getByRole("button", { name: "Comment" }))

    expect(await screen.findByRole("heading", { name: "4,257 Comments" })).toBeInTheDocument()
    const bodies = screen.getAllByText(/Brand new|Older/).map((el) => el.textContent)
    expect(bodies).toEqual(["Brand new", "Older"])
  })

  it("appends the next page with the cursor on Show more comments", async () => {
    const user = userEvent.setup()
    let cursor: string | null = null
    server.use(
      http.get("/api/videos/abcDEF12345/comments", ({ request }) => {
        cursor = new URL(request.url).searchParams.get("cursor")
        return HttpResponse.json<CommentPage>({
          items: [buildComment({ id: "c-2", body: "Second page", author: OTHER })],
          next_cursor: null,
        })
      })
    )
    renderList({ items: [buildComment({ id: "c-1", body: "First page", author: OTHER })], next_cursor: "cur-2" }, 2)

    await user.click(screen.getByRole("button", { name: "Show more comments" }))

    expect(await screen.findByText("Second page")).toBeInTheDocument()
    expect(cursor).toBe("cur-2")
    expect(screen.queryByRole("button", { name: "Show more comments" })).not.toBeInTheDocument()
  })

  it("loads replies once on the first expand and collapses on the second click", async () => {
    const user = userEvent.setup()
    let calls = 0
    server.use(
      http.get("/api/comments/root-1/replies", () => {
        calls++
        return HttpResponse.json<CommentPage>({
          items: [buildComment({ id: "r-1", parent_id: "root-1", body: "A reply", author: OTHER })],
          next_cursor: null,
        })
      })
    )
    renderList(
      { items: [buildComment({ id: "root-1", body: "Root", reply_count: 1, author: OTHER })], next_cursor: null },
      2
    )
    const toggle = screen.getByRole("button", { name: "1 reply" })

    await user.click(toggle)
    expect(await screen.findByText("A reply")).toBeInTheDocument()
    expect(toggle).toHaveAttribute("aria-expanded", "true")

    await user.click(toggle)
    expect(screen.queryByText("A reply")).not.toBeInTheDocument()
    await user.click(toggle)
    expect(await screen.findByText("A reply")).toBeInTheDocument()
    expect(calls).toBe(1)
  })

  it("removes a deleted root without replies and turns one with replies into a placeholder", async () => {
    const user = userEvent.setup()
    server.use(http.delete("/api/comments/:id", () => new HttpResponse(null, { status: 204 })))
    renderList(
      {
        items: [
          buildComment({ id: "own-1", body: "Lonely", reply_count: 0, author: FIXTURE_COMMENT_AUTHOR }),
          buildComment({ id: "own-2", body: "Has replies", reply_count: 2, author: FIXTURE_COMMENT_AUTHOR }),
        ],
        next_cursor: null,
      },
      5
    )

    const first = screen.getByText("Lonely").closest("li")!
    await user.click(within(first).getByRole("button", { name: "Delete" }))
    await user.click(await screen.findByRole("button", { name: "Delete", hidden: false }))
    await waitFor(() => expect(screen.queryByText("Lonely")).not.toBeInTheDocument())
    expect(screen.getByRole("heading", { name: "4 Comments" })).toBeInTheDocument()

    const second = screen.getByText("Has replies").closest("li")!
    await user.click(within(second).getByRole("button", { name: "Delete" }))
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Delete" }))

    expect(await screen.findByText("Comment deleted")).toBeInTheDocument()
    expect(screen.queryByText("Has replies")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "2 replies" })).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "3 Comments" })).toBeInTheDocument()
  })
})
