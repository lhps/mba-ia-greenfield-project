import type { Page } from "@playwright/test"

import { expect, login, test } from "./fixtures"

// 1 spec (specs/watch-comments.plan.md) → 1 file with one describe (feature = target_file stem) + N
// test() blocks. Upstream is faked server-side by mocks/ MSW via instrumentation.ts (see
// mocks/factories/comments.ts): othervideo1 has comment_count 4,256; roots page 1 (6 roots, with
// next_cursor) and page 2 (3 roots, no cursor); reserved ids below; a POST with body
// "rate-limit-trigger" answers 429. MSW remembers deletes until the next login, so every test that
// deletes starts by logging in. No page.route() of /api/** — real Route Handlers run.

const VIDEO = "othervideo1"
const OWN_ROOT_NO_REPLIES = "00000000-0000-4000-8000-000000000001"
const OWN_ROOT_WITH_REPLY = "00000000-0000-4000-8000-000000000002"
const OTHER_ROOT_WITH_REPLIES = "00000000-0000-4000-8000-000000000003"

const commentsRegion = (page: Page) => page.getByRole("region", { name: "Comments" })
const roots = (page: Page) =>
  commentsRegion(page).locator(":scope > ul > [data-slot='comment-item']")
const commentById = (page: Page, id: string) => page.locator(`[data-comment-id='${id}']`)
const header = (page: Page) => commentsRegion(page).getByRole("heading", { level: 2 })

function bffResponse(page: Page, match: (url: string) => boolean, method: string) {
  return page.waitForResponse((r) => match(r.url()) && r.request().method() === method)
}

// Deletes mutate the shared MSW state, so the file runs its tests in order in one worker.
test.describe.configure({ mode: "default" })

test.describe("watch-comments", () => {
  // 1. Exibir, publicar, responder e excluir comentários do vídeo

  test("1.1 publicar-comentario-apos-201", async ({ page }) => {
    await login(page)
    await page.goto(`/watch/${VIDEO}`)

    await expect(header(page)).toHaveText("4,256 Comments")
    await expect(commentsRegion(page).getByText("Sort by: Latest")).toBeVisible()

    const field = page.getByRole("textbox", { name: "Add a comment" })
    await field.click()
    await field.fill("Great video")
    const created = bffResponse(page, (u) => u.endsWith(`/api/videos/${VIDEO}/comments`), "POST")
    await page.getByRole("button", { name: "Comment", exact: true }).click()
    expect((await created).status()).toBe(201)

    const first = roots(page).first()
    await expect(first).toContainText("Great video")
    await expect(first).toContainText("@pixel_point")
    await expect(header(page)).toHaveText("4,257 Comments")
    await expect(field).toHaveValue("")
  })

  test("1.2 throttle-mantem-texto", async ({ page }) => {
    await login(page)
    await page.goto(`/watch/${VIDEO}`)

    const field = page.getByRole("textbox", { name: "Add a comment" })
    await field.click()
    await field.fill("rate-limit-trigger")
    const throttled = bffResponse(page, (u) => u.endsWith(`/api/videos/${VIDEO}/comments`), "POST")
    await page.getByRole("button", { name: "Comment", exact: true }).click()
    expect((await throttled).status()).toBe(429)

    await expect(
      page.getByRole("alert").filter({ hasText: "You're commenting too fast — try again in a moment." })
    ).toBeVisible()
    await expect(field).toHaveValue("rate-limit-trigger")
    await expect(header(page)).toHaveText("4,256 Comments")
  })

  test("1.3 show-more-e-respostas", async ({ page }) => {
    await page.goto(`/watch/${VIDEO}`)

    const showMore = page.getByRole("button", { name: "Show more comments" })
    await expect(showMore).toBeVisible()
    const firstPageCount = await roots(page).count()
    expect(firstPageCount).toBeGreaterThan(0)

    const nextPage = bffResponse(
      page,
      (u) => u.includes(`/api/videos/${VIDEO}/comments?cursor=`),
      "GET"
    )
    await showMore.click()
    expect((await nextPage).status()).toBe(200)
    await expect(roots(page)).toHaveCount(firstPageCount + 3)
    await expect(roots(page).last()).toContainText("Older viewer comment 9.")
    await expect(showMore).toHaveCount(0)

    const replyCalls: string[] = []
    page.on("request", (r) => {
      if (r.url().includes(`/api/comments/${OTHER_ROOT_WITH_REPLIES}/replies`)) {
        replyCalls.push(r.url())
      }
    })
    const root = commentById(page, OTHER_ROOT_WITH_REPLIES)
    const toggle = root.getByRole("button", { name: "2 replies" })
    await toggle.click()
    await expect(toggle).toHaveAttribute("aria-expanded", "true")
    const replies = root.getByRole("list", { name: "Replies" }).getByRole("listitem")
    await expect(replies).toHaveCount(2)
    expect(replyCalls).toHaveLength(1)

    await toggle.click()
    await expect(toggle).toHaveAttribute("aria-expanded", "false")
    await expect(replies).toHaveCount(0)
    await toggle.click()
    await expect(toggle).toHaveAttribute("aria-expanded", "true")
    await expect(replies).toHaveCount(2)
    expect(replyCalls).toHaveLength(1)
  })

  test("1.4 autor-exclui-comentario", async ({ page }) => {
    await login(page) // also resets the remembered MSW deletes
    await page.goto(`/watch/${VIDEO}`)
    await expect(header(page)).toHaveText("4,256 Comments")

    const ownRoot = commentById(page, OWN_ROOT_NO_REPLIES)
    await ownRoot.getByRole("button", { name: "Delete" }).click()
    const dialog = page.getByRole("alertdialog")
    await expect(dialog).toBeVisible()
    await expect
      .poll(() => dialog.evaluate((el) => el.contains(document.activeElement)))
      .toBe(true)

    let deleted = bffResponse(
      page,
      (u) => u.endsWith(`/api/comments/${OWN_ROOT_NO_REPLIES}`),
      "DELETE"
    )
    await dialog.getByRole("button", { name: "Delete" }).click()
    expect((await deleted).status()).toBe(204)
    await expect(ownRoot).toHaveCount(0)
    await expect(header(page)).toHaveText("4,255 Comments")

    const rootWithReply = commentById(page, OWN_ROOT_WITH_REPLY)
    await rootWithReply.getByRole("button", { name: "Delete" }).click()
    deleted = bffResponse(page, (u) => u.endsWith(`/api/comments/${OWN_ROOT_WITH_REPLY}`), "DELETE")
    await page.getByRole("alertdialog").getByRole("button", { name: "Delete" }).click()
    expect((await deleted).status()).toBe(204)
    await expect(rootWithReply).toContainText("Comment deleted")
    await expect(rootWithReply.getByRole("button", { name: /^(Like|Dislike|Reply|Delete)$/ })).toHaveCount(0)
    await expect(rootWithReply.getByRole("button", { name: "1 reply" })).toBeVisible()

    await expect(
      commentById(page, OTHER_ROOT_WITH_REPLIES).getByRole("button", { name: "Delete" })
    ).toHaveCount(0)
  })

  test("1.5 anonimo-sign-in-to-comment", async ({ page }) => {
    await page.goto(`/watch/${VIDEO}`)

    await expect(page.getByRole("textbox", { name: "Add a comment" })).toHaveCount(0)
    await page.getByRole("link", { name: "Sign in to comment" }).click()

    await expect(page).toHaveURL(/\/login\?next=/)
    expect(new URL(page.url()).searchParams.get("next")).toBe(`/watch/${VIDEO}`)
  })

  test("1.6 validacao-tamanho-do-corpo", async ({ page }) => {
    await login(page)
    await page.goto(`/watch/${VIDEO}`)

    const field = page.getByRole("textbox", { name: "Add a comment" })
    const submit = page.getByRole("button", { name: "Comment", exact: true })
    const counter = page.locator("[data-slot='comment-counter']")
    await field.click()
    await expect(page.getByRole("button", { name: "Cancel" })).toBeVisible()
    await expect(submit).toBeDisabled()

    await field.fill("     ")
    await expect(submit).toBeDisabled()

    await field.fill("a".repeat(2001))
    await expect(submit).toBeDisabled()
    await expect(counter).toHaveText("2001/2000")

    await field.press("Backspace")
    await expect(counter).toHaveText("2000/2000")
    await expect(submit).toBeEnabled()
  })
})
