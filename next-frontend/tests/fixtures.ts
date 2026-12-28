import { test as base, expect, type Page } from "@playwright/test";

type NetworkFixtures = {
  network: void;
};

// MSW runs server-side in the containerized Next.js dev server via
// instrumentation.ts (MSW_ENABLED=true). This fixture is auto-applied to
// every E2E test to document that contract. Rules:
//   - Do NOT page.route() /api/** — it short-circuits real Route Handlers.
//   - Do NOT reach the real NestJS API — upstream is faked by mocks/ handlers.
//   - Per-scenario outcomes use reserved trigger fixtures in shared handlers
//     (e.g. "conflict@example.com" → 409); no per-test server.use() here.
export const test = base.extend<NetworkFixtures>({
  network: [async ({}, use) => { await use(); }, { auto: true }],
});

export { expect };

// Logs in through the real login form (the BFF seals the iron-session cookie). `next` exercises
// the ?next= return-to; without it the browser stays wherever the login page sends it.
export async function login(
  page: Page,
  { email = "owner@example.com", next }: { email?: string; next?: string } = {}
) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email address").fill(email);
  await page.getByLabel("Password", { exact: true }).fill("secret123");
  const loginResponse = page.waitForResponse(
    (r) => r.url().includes("/api/auth/login") && r.request().method() === "POST"
  );
  await page.getByRole("button", { name: "Sign in" }).click();
  expect((await loginResponse).status()).toBe(200);
}
