// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CommentItem } from "@/components/comments/comment-item"
import type { Comment, ReactionState } from "@/lib/api/contracts"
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
})
