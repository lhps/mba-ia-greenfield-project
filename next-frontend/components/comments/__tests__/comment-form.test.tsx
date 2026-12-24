// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { http, HttpResponse } from "msw"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { CommentForm } from "@/components/comments/comment-form"
import type { Comment } from "@/lib/api/contracts"
import { buildComment } from "@/mocks/factories/comments"
import { server } from "@/mocks/server"

const { pushMock } = vi.hoisted(() => ({ pushMock: vi.fn() }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: pushMock }) }))

const ENDPOINT = "/api/videos/abcDEF12345/comments"

function renderForm(props: Partial<React.ComponentProps<typeof CommentForm>> = {}) {
  const onCreated = vi.fn()
  render(
    <CommentForm
      publicId="abcDEF12345"
      viewerNickname="pixel_point"
      loginHref={null}
      onCreated={onCreated}
      {...props}
    />
  )
  return { onCreated }
}

beforeEach(() => pushMock.mockClear())

describe("<CommentForm />", () => {
  it("posts the trimmed body and hands the 201 comment over, then clears", async () => {
    const user = userEvent.setup()
    const created = buildComment({ id: "c-new", body: "Great video" })
    let sent: unknown
    server.use(
      http.post(ENDPOINT, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json<Comment>(created, { status: 201 })
      })
    )
    const { onCreated } = renderForm()

    await user.type(screen.getByRole("textbox", { name: "Add a comment" }), "  Great video  ")
    await user.click(screen.getByRole("button", { name: "Comment" }))

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(created))
    expect(sent).toEqual({ body: "Great video" })
    expect(screen.getByRole("textbox", { name: "Add a comment" })).toHaveValue("")
  })

  it("keeps the body and shows the throttle message on 429", async () => {
    const user = userEvent.setup()
    server.use(
      http.post(ENDPOINT, () =>
        HttpResponse.json(
          { statusCode: 429, message: "ThrottlerException: Too Many Requests" },
          { status: 429 }
        )
      )
    )
    const { onCreated } = renderForm()

    await user.type(screen.getByRole("textbox", { name: "Add a comment" }), "again")
    await user.click(screen.getByRole("button", { name: "Comment" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "You're commenting too fast — try again in a moment."
    )
    expect(screen.getByRole("textbox", { name: "Add a comment" })).toHaveValue("again")
    expect(onCreated).not.toHaveBeenCalled()
  })

  it("disables Comment for a blank body or more than 2,000 characters", async () => {
    const user = userEvent.setup()
    renderForm()
    const field = screen.getByRole("textbox", { name: "Add a comment" })

    await user.type(field, "   ")
    expect(screen.getByRole("button", { name: "Comment" })).toBeDisabled()

    fireEvent.change(field, { target: { value: "x".repeat(2001) } })
    expect(screen.getByRole("button", { name: "Comment" })).toBeDisabled()
    expect(screen.getByText("2001/2000")).toBeInTheDocument()

    fireEvent.change(field, { target: { value: "x".repeat(2000) } })
    expect(screen.getByRole("button", { name: "Comment" })).toBeEnabled()
  })

  it("sends parent_id in reply mode", async () => {
    const user = userEvent.setup()
    let sent: unknown
    server.use(
      http.post(ENDPOINT, async ({ request }) => {
        sent = await request.json()
        return HttpResponse.json<Comment>(buildComment({ parent_id: "root-1" }), { status: 201 })
      })
    )
    const { onCreated } = renderForm({ parentId: "root-1" })

    await user.type(screen.getByRole("textbox", { name: "Add a reply" }), "Agreed")
    await user.click(screen.getByRole("button", { name: "Reply" }))

    await waitFor(() => expect(onCreated).toHaveBeenCalled())
    expect(sent).toEqual({ body: "Agreed", parent_id: "root-1" })
  })

  it("shows a Sign in link instead of the field for anonymous viewers", () => {
    renderForm({ loginHref: "/login?next=%2Fwatch%2FabcDEF12345" })

    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Sign in to comment" })).toHaveAttribute(
      "href",
      "/login?next=%2Fwatch%2FabcDEF12345"
    )
  })
})
