# phase-07-home-search-frontend — Progress

**Status:** in_progress
**SIs:** 7/19 completed

### SI-07.0.1 — Infra: install batch shadcn primitives
- **Status:** completed
- **Tests:** no tests
- **Observations:**
  - shadcn CLI 4.24.1 resolved the `@/lib/utils` alias wrongly: it emitted `import { cn } from "cn"` and added the unrelated npm package `cn@^0.5.2` to package.json; removed via `npm uninstall cn` and restored the original package-lock.json (only residual diff was an `fsevents` `dev` flag).
  - CLI also prompted to overwrite `components/ui/button.tsx`; answered no — project Button kept intact.
  - Generated `size="icon-sm"` does not exist on the project Button → switched to `size="icon"`. Lucide `XIcon` replaced with an aria-hidden `×` placeholder (close-icon arrives in SI-07.0.3; drift audit SI-07.11.0 decides the swap).
  - Tokens: overlay `bg-[var(--overlay)]` (existing `--overlay` var has no `--color-*` mapping), content `bg-background text-foreground border-border`.
  - Plan said "commitar o arquivo gerado" — git ops left to the user per /implement rules.

### SI-07.0.2 — Tests shadcn batch (sheet)
- **Status:** completed
- **Tests:** 5 passing
- **Observations:**
  - Overlay-dismiss test uses `userEvent.setup({ pointerEventsCheck: 0 })` because Radix sets `pointer-events: none` on `<body>` while the modal is open.
  - `.claude/rules/next-frontend-ui.md` lists a `bg-overlay` semantic class, but `app/globals.css` has no `--color-overlay` mapping (only the raw `--overlay` var) — rule/registry mismatch, out of scope here.

### SI-07.0.3 — Custom-business simple group: close-icon + home-icon + menu-icon + search-icon + sign-out-icon + subscriptions-icon
- **Status:** pending
- **Tests:** —
- **Observations:**
  - PARTIAL (paused 2026-12-29): `menu-icon.tsx` and `search-icon.tsx` created from real Figma TopNav assets (node 150:1269; menu = Frame 1 `I150:1269;62:1860`, search = Vector `I150:1269;62:1882`), source viewBoxes kept verbatim.
  - Figma MCP Starter-plan call limit reached before SideNav (152:1588) and Account panel Aside (150:1373) could be fetched. `close-icon`, `home-icon`, `sign-out-icon`, `subscriptions-icon` still pending — user chose to pause and resume when the limit resets (no hand-authored placeholders).

### SI-07.0.4 — Custom-business simple group: category-chips + home-feed + search-results + video-grid
- **Status:** completed
- **Tests:** 6 passing (video-grid 3, category-chips 3); tsc + eslint clean
- **Observations:**
  - Executed out of Deliverables order (before SI-07.0.3 finished) with user approval — no dependency on 07.0.3; 07.0.3 paused on the Figma MCP rate limit.
  - Built without a Figma fetch (rate limit): grid breakpoints (1 / sm:2 / lg:3 / 2xl:4) and chip styling (`bg-secondary`, active `bg-foreground text-background`, `rounded-[var(--radius-2)]`) are provisional; drift audit SI-07.14.0 reconciles them against Figma 143:948.
  - `CategoryChips` takes a view-model `{ slug, name }[]` (structurally `CategoryResponseDto`); the `Category` contract alias lands in SI-07.13.
  - `metaLabel` ("{views} • {relative date}") is now duplicated in video-grid, subscription-feed-more and the watch page — candidate for extraction into `lib/format.ts` (out of scope).
  - Empty strings: Home "No videos yet", Search "No results" (search spec); Search heading `<h1>` "Results for “{term}”".

### SI-07.0.5 — Custom-business simple group: account-panel + side-nav + top-nav
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.9 — BFF Route Handler: GET /api/channels/me
- **Status:** completed
- **Tests:** 4 passing; tsc + eslint clean
- **Observations:**
  - Pass-through via `forwardAuthed`, mirroring `app/api/me/subscriptions/route.ts`; reuses the existing shared `GET /channels/me` MSW handler (no new fixture needed).

### SI-07.10 — BFF Route Handlers: GET /api/videos e GET /api/videos/search
- **Status:** completed
- **Tests:** 15 passing (videos 9, search 6); regression on `app/api/videos/**`, `app/api/me/subscriptions/videos`, `components/subscriptions` green (80 total); tsc + eslint clean
- **Observations:**
  - Plan said `Category = CategoryList[number]`, but `GET /categories` returns `CategoryListResponseDto` `{ items }` → implemented `Category = CategoryList["items"][number]`.
  - `PublicVideoPage` repointed from `/me/subscriptions/videos` to `/videos` (same `PublicVideoPageDto`); subscription consumers unaffected.
  - Added `forwardPublic` to `lib/api/forward-authed.ts` (no bearer, no refresh, reuses the private `toNextResponse` pass-through) — needed because the existing helpers only cover authed / optional-auth calls.
  - `GET /categories` handler lives in its own `mocks/handlers/categories.ts` (SRP), registered in the barrel; catalog + search handlers sit before `/videos/:id` in `mocks/handlers/videos.ts`.
  - Reserved fixtures follow `specs/home.plan.md` + `specs/search.plan.md`: categories seed + `documentarios` (empty) + `falha-proxima` (next page alternates 500/200); search terms `react` (24+6), `sem-resultados`, `throttled` (429), `throttled-next` (next page alternates 429/200). The alternating counters make a retry succeed and keep E2E re-runs deterministic against a long-lived dev server.
  - Any other search term matches catalog titles in one page; a cursor on a non-reserved term → 400.

### SI-07.11.0 — Drift audit: Shell de navegação (TopNav, SideNav, painel da conta)
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.11a — Tela de Shell de navegação (TopNav, SideNav, painel da conta) (visual shell)
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.11b — Tela de Shell de navegação (TopNav, SideNav, painel da conta) (lógica & wiring)
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.12 — Hook compartilhado de listas com cursor e sentinel de scroll infinito
- **Status:** completed
- **Tests:** 12 passing (use-cursor-list 5, use-infinite-scroll 7); subscriptions regression 15/15 unchanged; tsc + eslint clean
- **Observations:**
  - Plan named the scroll test `use-infinite-scroll.test.ts`; created as `.tsx` because it renders a JSX sentinel component.
  - `useCursorList` guards in-flight calls with a ref (not only `pending` state) so two triggers in the same tick (sentinel + click) issue one request.
  - `useInfiniteScroll` (re)creates the observer only while `hasMore && !pending && !failed`; re-arming after a page loads lets the observer fire again if the sentinel is still on screen. Default `rootMargin` "400px 0px".
  - `onUnauthorized` is optional; without it a 401 marks the list `failed` like any other error.

### SI-07.13 — Leituras server-side das listagens com o endereço do visitante
- **Status:** completed
- **Tests:** 26 passing (forwarding 18 incl. 3 new, listings 8); regression `app/api/videos/**` green; tsc + eslint clean
- **Observations:**
  - `forwarding.test.ts` now mocks `@/lib/env` with a switchable `TRUSTED_PROXY_HOPS` (default 0) so the existing 0-hop cases stay unchanged and the new 1-hop cases can raise it.
  - `getCategories()` also returns the discriminated `ListingResult` (data = `items` array) for uniformity, per the plan's "todas retornam um resultado discriminado".
  - `category-not-found` requires both 404 and `error: "CATEGORY_NOT_FOUND"`; any other 404 throws.
  - Executed out of Deliverables order with user approval (non-Figma batch while SI-07.0.3 waits on the Figma rate limit).

### SI-07.14.0 — Drift audit: Página inicial (grid + filtro por categoria)
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.14a — Tela de Página inicial (grid + filtro por categoria) (visual shell)
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.14b — Tela de Página inicial (grid + filtro por categoria) (lógica & wiring)
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.15.0 — Drift audit: Resultados de busca
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.15a — Tela de Resultados de busca (visual shell)
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.15b — Tela de Resultados de busca (lógica & wiring)
- **Status:** pending
- **Tests:** —
- **Observations:** none

### SI-07.16 — Layout responsivo de `/watch/[publicId]` e `/subscriptions`
- **Status:** pending
- **Tests:** —
- **Observations:** none
