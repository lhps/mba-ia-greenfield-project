import type { Page } from "@playwright/test"

import { expect, login, test } from "./fixtures"

// 1 spec (specs/watch-social.plan.md) → 1 file with one describe (feature = target_file stem) + N
// test() blocks. Upstream is faked server-side by mocks/ MSW via instrumentation.ts; reserved
// public_id triggers: othervideo1 → ready video of "other_channel" (9,880 subscribers, 1,200 likes),
// missingchan → channel "missing-channel" whose subscription answers 404, processing0 → owner's
// draft still processing, any other id → video of the logged-in user's channel "pixel_point".
// No page.route() of /api/** — real Route Handlers run.

const OTHER_VIDEO = "othervideo1"

// Waits for the BFF answer to the next click. The toggle ignores clicks while a request is in
// flight, so each step waits for its response before the next click.
function bffResponse(page: Page, path: string, method: string) {
  return page.waitForResponse((r) => r.url().endsWith(path) && r.request().method() === method)
}

// The video's like/dislike pill (comment reactions on the same page use the "sm" size).
const videoReactions = (page: Page) =>
  page.locator("[data-slot='reaction-buttons'][data-size='md']")

function loginRedirectTarget(page: Page) {
  const url = new URL(page.url())
  return { pathname: url.pathname, next: url.searchParams.get("next") }
}

test.describe("watch-social", () => {
  // 1. Curtir/descurtir o vídeo e inscrever-se ou cancelar inscrição no canal do vídeo

  test("1.1 curtir-video-logado", async ({ page }) => {
    await login(page, { next: `/watch/${OTHER_VIDEO}` })
    await expect(page).toHaveURL(`/watch/${OTHER_VIDEO}`)

    const like = videoReactions(page).getByRole("button", { name: "Like", exact: true })
    const dislike = videoReactions(page).getByRole("button", { name: "Dislike", exact: true })
    await expect(like).toContainText("1.2K")
    await expect(like).toHaveAttribute("aria-pressed", "false")

    const reactionPath = `/api/videos/${OTHER_VIDEO}/reaction`
    let response = bffResponse(page, reactionPath, "PUT")
    await like.click()
    await expect(like).toHaveAttribute("aria-pressed", "true")
    const liked = await response
    expect(liked.status()).toBe(200)
    const { like_count } = (await liked.json()) as { like_count: number }
    expect(like_count).toBe(1201)
    await expect(like).toContainText("1.2K")

    response = bffResponse(page, reactionPath, "PUT")
    await dislike.click()
    await expect(dislike).toHaveAttribute("aria-pressed", "true")
    await expect(like).toHaveAttribute("aria-pressed", "false")
    expect((await response).status()).toBe(200)

    response = bffResponse(page, reactionPath, "DELETE")
    await dislike.click()
    expect((await response).status()).toBe(200)
    await expect(like).toHaveAttribute("aria-pressed", "false")
    await expect(dislike).toHaveAttribute("aria-pressed", "false")
  })

  test("1.2 inscrever-otimista-e-reverter-em-erro", async ({ page }) => {
    await login(page)
    await page.goto(`/watch/${OTHER_VIDEO}`)

    const count = page.locator("[data-slot='subscriber-count']")
    await expect(page.getByRole("button", { name: "Subscribe", exact: true })).toBeVisible()
    await expect(count).toHaveText("9.88K subscribers")

    const subscriptionPath = "/api/channels/other_channel/subscription"
    let response = bffResponse(page, subscriptionPath, "PUT")
    await page.getByRole("button", { name: "Subscribe", exact: true }).click()
    await expect(page.getByRole("button", { name: "Subscribed" })).toBeVisible()
    const subscribed = await response
    expect(subscribed.status()).toBe(200)
    expect(await subscribed.json()).toEqual({ subscriber_count: 9881, is_subscribed: true })
    await expect(count).toHaveText("9.88K subscribers")

    response = bffResponse(page, subscriptionPath, "DELETE")
    await page.getByRole("button", { name: "Subscribed" }).click()
    expect((await response).status()).toBe(200)
    await expect(page.getByRole("button", { name: "Subscribe", exact: true })).toBeVisible()

    // Channel gone upstream: the optimistic value reverts and an inline message appears.
    await page.goto("/watch/missingchan")
    await expect(count).toHaveText("3 subscribers")
    response = bffResponse(page, "/api/channels/missing-channel/subscription", "PUT")
    await page.getByRole("button", { name: "Subscribe", exact: true }).click()
    expect((await response).status()).toBe(404)
    await expect(page.getByRole("button", { name: "Subscribe", exact: true })).toBeVisible()
    await expect(count).toHaveText("3 subscribers")
    await expect(
      page.getByRole("alert").filter({ hasText: "This channel is no longer available" })
    ).toBeVisible()
  })

  test("1.3 anonimo-redirecionado-para-login", async ({ page }) => {
    const reactionWrites: string[] = []
    page.on("request", (r) => {
      if (r.url().includes(`/api/videos/${OTHER_VIDEO}/reaction`)) reactionWrites.push(r.method())
    })

    await page.goto(`/watch/${OTHER_VIDEO}`)
    await expect(videoReactions(page).getByRole("button", { name: "Like", exact: true })).toBeVisible()
    await expect(videoReactions(page).getByRole("button", { name: "Dislike", exact: true })).toBeVisible()
    await expect(page.getByRole("link", { name: "Subscribe" })).toBeVisible()

    await videoReactions(page).getByRole("button", { name: "Like", exact: true }).click()
    await expect(page).toHaveURL(/\/login\?next=/)
    expect(loginRedirectTarget(page)).toEqual({ pathname: "/login", next: `/watch/${OTHER_VIDEO}` })
    expect(reactionWrites).toEqual([])

    await page.goto(`/watch/${OTHER_VIDEO}`)
    await page.getByRole("link", { name: "Subscribe" }).click()
    await expect(page).toHaveURL(/\/login\?next=/)
    expect(loginRedirectTarget(page)).toEqual({ pathname: "/login", next: `/watch/${OTHER_VIDEO}` })
  })

  test("1.4 dono-nao-ve-subscribe", async ({ page }) => {
    await login(page)
    await page.goto("/watch/abcDEF12345")

    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(page.locator("[data-slot='subscriber-count']")).toHaveText("1.25K subscribers")
    await expect(page.getByRole("button", { name: /^Subscribed?$/ })).toHaveCount(0)
    await expect(page.getByRole("link", { name: /^Subscribed?$/ })).toHaveCount(0)
  })

  test("1.5 video-nao-pronto-sem-reacoes", async ({ page }) => {
    await login(page)

    const reactionCalls: string[] = []
    page.on("request", (r) => {
      if (r.url().includes("/api/videos/processing0/reaction")) reactionCalls.push(r.url())
    })

    await page.goto("/watch/processing0")
    await expect(page.getByRole("status")).toHaveText("Processing…")
    await expect(videoReactions(page).getByRole("button", { name: "Like", exact: true })).toHaveCount(0)
    await expect(videoReactions(page).getByRole("button", { name: "Dislike", exact: true })).toHaveCount(0)
    expect(reactionCalls).toEqual([])
  })
})
