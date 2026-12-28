import type { Page } from "@playwright/test"

import { expect, login, test } from "./fixtures"

// 1 spec (specs/subscriptions.plan.md) → 1 file with one describe (feature = target_file stem) + N
// test() blocks. Upstream is faked server-side by mocks/ MSW via instrumentation.ts (see
// mocks/factories/channels.ts): the default login follows 9 channels (page 1 = 6 with a cursor,
// page 2 = 3) and its feed has 12 videos feedvid0001…0012, newest first (page 1 = 8, page 2 = 4);
// no-subs@example.com logs in with empty lists. No page.route() of /api/** — real Route Handlers run.

const channelsRegion = (page: Page) => page.getByRole("region", { name: "Channels" })
const feedRegion = (page: Page) => page.getByRole("region", { name: "Subscription feed" })
const feedCards = (page: Page) => feedRegion(page).getByRole("link")

const feedId = (n: number) => `feedvid${n.toString().padStart(4, "0")}`

test.describe("subscriptions", () => {
  // 1. Exibir canais seguidos e carregar o feed de vídeos dos canais seguidos

  test("1.1 anonimo-redirecionado-para-login", async ({ page }) => {
    await page.goto("/subscriptions")
    await expect(page).toHaveURL(/\/login\?next=/)
    expect(new URL(page.url()).searchParams.get("next")).toBe("/subscriptions")

    await page.getByLabel("Email address").fill("owner@example.com")
    await page.getByLabel("Password", { exact: true }).fill("secret123")
    await page.getByRole("button", { name: "Sign in" }).click()

    await expect(page).toHaveURL("/subscriptions")
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Subscriptions")
  })

  test("1.2 logado-ve-canais-e-feed", async ({ page }) => {
    await login(page)
    await page.goto("/subscriptions")

    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1)
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Subscriptions")

    const channelLinks = channelsRegion(page).getByRole("link")
    await expect(channelLinks).toHaveCount(6)
    for (const link of await channelLinks.all()) {
      await expect(link).toHaveAttribute("href", /^\/channels\/[^/]+$/)
      await expect(link.locator("[data-slot='avatar']")).toBeVisible()
      await expect(link).not.toHaveText("")
    }

    // Newest first, in fixture order. PublicVideoDto has no channel yet, so cards carry no
    // channel name (known gap, tracked as a backend follow-up).
    await expect(feedCards(page)).toHaveCount(8)
    const hrefs = await feedCards(page).evaluateAll((links) =>
      links.map((a) => a.getAttribute("href"))
    )
    expect(hrefs).toEqual(Array.from({ length: 8 }, (_, i) => `/watch/${feedId(i + 1)}`))

    const firstCard = feedCards(page).first()
    await expect(firstCard.locator("img")).toBeVisible() // decorative thumbnail (alt="")
    await expect(firstCard.getByText(/^\d+:\d{2}$/)).toBeVisible()
    await expect(firstCard).toContainText("Feed video 1")
    await expect(firstCard.getByText(/ views • .+ ago$/)).toBeVisible()

    await firstCard.click()
    await expect(page).toHaveURL(`/watch/${feedId(1)}`)
  })

  test("1.3 show-more-acrescenta-e-some", async ({ page }) => {
    await login(page)
    await page.goto("/subscriptions")
    await expect(feedCards(page)).toHaveCount(8)

    // Add network latency (no interception) so the pending state is observable.
    const cdp = await page.context().newCDPSession(page)
    await cdp.send("Network.enable")
    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 800,
      downloadThroughput: -1,
      uploadThroughput: -1,
    })

    // While loading, the spinner (role status, "Loading") joins the button's accessible name.
    const showMore = feedRegion(page).getByRole("button", { name: /^(Loading )?Show more$/ })
    const feedPage = page.waitForResponse(
      (r) => r.url().includes("/api/me/subscriptions/videos?cursor=") && r.request().method() === "GET"
    )
    await showMore.click()
    await expect(showMore).toHaveAttribute("aria-busy", "true")
    await expect(showMore.locator("[data-slot='spinner']")).toBeVisible()
    expect((await feedPage).status()).toBe(200)

    await cdp.send("Network.emulateNetworkConditions", {
      offline: false,
      latency: 0,
      downloadThroughput: -1,
      uploadThroughput: -1,
    })

    await expect(feedCards(page)).toHaveCount(12)
    await expect(feedCards(page).nth(8)).toHaveAttribute("href", `/watch/${feedId(9)}`)
    await expect(showMore).toHaveCount(0)

    const moreChannels = channelsRegion(page).getByRole("button", { name: "Show more channels" })
    const channelsPage = page.waitForResponse(
      (r) => r.url().includes("/api/me/subscriptions?cursor=") && r.request().method() === "GET"
    )
    await moreChannels.click()
    expect((await channelsPage).status()).toBe(200)
    await expect(channelsRegion(page).getByRole("link")).toHaveCount(9)
    await expect(moreChannels).toHaveCount(0)
  })

  test("1.4 sem-inscricoes-estado-vazio", async ({ page }) => {
    await login(page, { email: "no-subs@example.com" })
    await page.goto("/subscriptions")

    await expect(page.getByText("You're not subscribed to any channel yet")).toBeVisible()
    await expect(feedRegion(page)).toHaveCount(0)
    await expect(page.getByRole("link", { name: /Feed video/ })).toHaveCount(0)
    await expect(page.getByRole("button", { name: /^Show more/ })).toHaveCount(0)
  })

  test("1.5 link-subscriptions-so-para-logado", async ({ page }) => {
    await page.goto("/")
    const strip = page.locator("[data-slot='header-strip']")
    await expect(strip.getByRole("link", { name: "StreamTube home" })).toHaveAttribute("href", "/")
    await expect(strip.getByRole("link", { name: "Subscriptions" })).toHaveCount(0)

    await login(page)
    await page.goto("/")
    const subscriptionsLink = strip.getByRole("link", { name: "Subscriptions" })
    await expect(subscriptionsLink).toBeVisible()

    await subscriptionsLink.click()
    await expect(page).toHaveURL("/subscriptions")
  })
})
