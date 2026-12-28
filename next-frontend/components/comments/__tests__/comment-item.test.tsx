// @vitest-environment jsdom
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CommentItem } from "@/components/comments/comment-item"
import type { Comment, CommentPage, ReactionState } from "@/lib/api/contracts"
import { buildComment, FIXTURE_COMMENT_AUTHOR } from "@/mocks/factories/comments"
import { server } from "@/mocks/server"

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }))

const OTHER = { nickname: "other_viewer", name: "Other Viewer" }

function renderItem(comment: Comment, loginHref: string | null = null) {
  const onRemove = vi.fn()
  render(
    <ul>
      <CommentItem
        comment={comment}
        publicId="abcDEF12345"
        viewerNickname={FIXTURE_COMMENT_AUTHOR.nickname}
        loginHref={loginHref}
        onCountChange={vi.fn()}
        onRemove={onRemove}
      />
    </ul>
  )
  return { onRemove }
}

beforeEach(() => pushMock.mockClear())

describe("<CommentItem />", () => {
  it("shows Delete only to the author", () => {
    renderItem(buildComment({ id: "c-own", author: FIXTURE_COMMENT_AUTHOR, body: "Mine" }))
    renderItem(buildComment({ id: "c-other", author: OTHER, body: "Theirs" }))

    expect(screen.getAllByRole("button", { name: "Delete" })).toHaveLength(1)
  })

  it("renders the placeholder without any action", () => {
    renderItem(
      buildComment({ id: "c-del", deleted: true, body: null, author: null, reply_count: 1 })
    )

    expect(screen.getByText("Comment deleted")).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: /Like|Dislike|Reply|Delete/ })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "1 reply" })).toBeInTheDocument()
  })

  it("offers Reply on roots only", () => {
    renderItem(buildComment({ id: "root", parent_id: null, author: OTHER, body: "Root" }))
    renderItem(buildComment({ id: "reply", parent_id: "root", author: OTHER, body: "Child" }))

    expect(screen.getAllByRole("button", { name: "Reply" })).toHaveLength(1)
  })

  it("toggles a comment like through the comment reaction route", async () => {
    const user = userEvent.setup()
    server.use(
      http.put("/api/comments/c-1/reaction", () =>
        HttpResponse.json<ReactionState>({ like_count: 246, my_reaction: "like" })
      )
    )
    renderItem(buildComment({ id: "c-1", author: OTHER, like_count: 245, my_reaction: null }))

    await user.click(screen.getByRole("button", { name: "Like" }))

    expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute("aria-pressed", "true")
    expect(await screen.findByText("246")).toBeInTheDocument()
  })

  it("drops the item when the comment vanished upstream", async () => {
    const user = userEvent.setup()
    server.use(
      http.put("/api/comments/c-gone/reaction", () =>
        HttpResponse.json(
          { statusCode: 404, error: "COMMENT_NOT_FOUND", message: "Comment not found", code: null },
          { status: 404 }
        )
      )
    )
    const { onRemove } = renderItem(buildComment({ id: "c-gone", author: OTHER }))

    await user.click(screen.getByRole("button", { name: "Like" }))

    await vi.waitFor(() => expect(onRemove).toHaveBeenCalledWith("c-gone"))
  })

  it("sends anonymous Reply clicks to login", async () => {
    const user = userEvent.setup()
    renderItem(buildComment({ id: "root", author: OTHER }), "/login?next=%2Fwatch%2FabcDEF12345")

    await user.click(screen.getByRole("button", { name: "Reply" }))

    expect(pushMock).toHaveBeenCalledWith("/login?next=%2Fwatch%2FabcDEF12345")
  })
  describe("replies", () => {
    const reply = (id: string, body: string) =>
      buildComment({ id, parent_id: "root", author: OTHER, body })
    const page = (items: Comment[], next_cursor: string | null = null) =>
      HttpResponse.json<CommentPage>({ items, next_cursor })
    const POSTED = buildComment({
      id: "r-new",
      parent_id: "root",
      author: FIXTURE_COMMENT_AUTHOR,
      body: "My new reply",
    })

    async function postReply(user: ReturnType<typeof userEvent.setup>) {
      server.use(http.post("/api/videos/abcDEF12345/comments", () => HttpResponse.json(POSTED)))
      await user.click(screen.getByRole("button", { name: "Reply" }))
      const form = screen.getByRole("textbox", { name: "Add a reply" }).closest("form")!
      await user.type(within(form).getByRole("textbox"), "My new reply")
      await user.click(within(form).getByRole("button", { name: "Reply" }))
    }

    it("loads the existing replies when the viewer replies to a never-opened thread", async () => {
      const user = userEvent.setup()
      server.use(
        http.get("/api/comments/root/replies", () =>
          page([reply("r1", "First reply"), reply("r2", "Second reply"), POSTED])
        )
      )
      renderItem(buildComment({ id: "root", author: OTHER, reply_count: 2 }))

      await postReply(user)

      expect(await screen.findByText("First reply")).toBeInTheDocument()
      expect(screen.getByText("Second reply")).toBeInTheDocument()
      expect(screen.getAllByText("My new reply")).toHaveLength(1)
      expect(screen.getByRole("button", { name: "3 replies" })).toBeInTheDocument()
    })

    it("lists a reply posted mid-pagination once after the last page loads", async () => {
      const user = userEvent.setup()
      server.use(
        http.get("/api/comments/root/replies", ({ request }) =>
          new URL(request.url).searchParams.get("cursor")
            ? page([reply("r2", "Second reply"), POSTED])
            : page([reply("r1", "First reply")], "cursor-1")
        )
      )
      renderItem(buildComment({ id: "root", author: OTHER, reply_count: 2 }))

      await user.click(screen.getByRole("button", { name: "2 replies" }))
      expect(await screen.findByText("First reply")).toBeInTheDocument()
      await postReply(user)
      expect(await screen.findByText("My new reply")).toBeInTheDocument()

      await user.click(screen.getByRole("button", { name: "Show more replies" }))

      expect(await screen.findByText("Second reply")).toBeInTheDocument()
      expect(screen.getAllByText("My new reply")).toHaveLength(1)
      const items = within(screen.getByRole("list", { name: "Replies" })).getAllByRole("listitem")
      expect(items.map((li) => li.getAttribute("data-comment-id"))).toEqual(["r1", "r2", "r-new"])
    })

    it("fetches a replies page once on a double click of Show more replies", async () => {
      const user = userEvent.setup()
      let pageTwoCalls = 0
      server.use(
        http.get("/api/comments/root/replies", async ({ request }) => {
          if (!new URL(request.url).searchParams.get("cursor")) {
            return page([reply("r1", "First reply")], "cursor-1")
          }
          pageTwoCalls += 1
          await new Promise((resolve) => setTimeout(resolve, 20))
          return page([reply("r2", "Second reply")])
        })
      )
      renderItem(buildComment({ id: "root", author: OTHER, reply_count: 2 }))

      await user.click(screen.getByRole("button", { name: "2 replies" }))
      await screen.findByText("First reply")
      await user.dblClick(screen.getByRole("button", { name: "Show more replies" }))

      expect(await screen.findByText("Second reply")).toBeInTheDocument()
      expect(screen.getAllByText("Second reply")).toHaveLength(1)
      expect(pageTwoCalls).toBe(1)
    })
  })
})
