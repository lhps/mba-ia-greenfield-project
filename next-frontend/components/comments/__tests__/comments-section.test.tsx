// @vitest-environment jsdom
import { render, screen } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"

import { CommentsSection } from "@/components/comments/comments-section"

const { getFirstCommentsPage } = vi.hoisted(() => ({ getFirstCommentsPage: vi.fn() }))
vi.mock("@/app/watch/[publicId]/data", () => ({ getFirstCommentsPage }))
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }))

const props = { publicId: "abcDEF12345", commentCount: 7, viewerNickname: null, loginHref: null }

describe("<CommentsSection />", () => {
  it("shows an inline error, not a crash, when the first page cannot be loaded", async () => {
    getFirstCommentsPage.mockResolvedValueOnce(null)

    render(await CommentsSection(props))

    expect(screen.getByRole("heading", { name: "7 Comments" })).toBeInTheDocument()
    expect(screen.getByRole("alert")).toHaveTextContent("Couldn't load comments")
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
  })
})
