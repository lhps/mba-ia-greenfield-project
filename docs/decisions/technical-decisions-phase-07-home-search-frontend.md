---
scope_type: phase
related_phases: [7]
status: decided
date: 2026-12-28
scope_description: "Frontend slice of Phase 07 (home, search and navigation): the app shell (header/navbar with logo, search bar, login button/avatar and side navigation), how it adapts to mobile, the home grid with category chips, the search results page and the infinite-scroll mechanics. Every backend contract it consumes is settled in phase-07-home-search/TD-01..TD-07 (merged into dev, PR #16) and is NOT reopened here."
covers_capabilities:
  - "Header/navbar com logo, barra de busca, botão de login/avatar e navegação"
  - "Layout responsivo para dispositivos móveis"
  - "Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)"
  - "Filtro de vídeos por categoria na home"
  - "Barra de busca (pesquisa por título e canal)"
  - "Paginação ou scroll infinito nas listagens de vídeos"
depends_on_slices: [phase-07-home-search]
---

# Technical Decisions — Fase 07: Página Inicial, Busca e Navegação (frontend slice)

_Subprojects in scope:_

- `next-frontend/` — primary subproject. Owns the app shell (TopNav, SideNav, account panel), the responsive behavior, the home page, the search results page and the BFF routes for the next pages of each listing. Covered by TD-01..TD-07.
- `nestjs-project/` — no open decision. The catalog, category filter, search, ranking, cursor and throttle contracts are decided and implemented in `phase-07-home-search` (PR #16). This slice adds no backend change.

The four listing bullets (grid, category filter, search, infinite scroll) are also listed in the backend slice's `covers_capabilities`. The backend owns their contracts, and this slice owns their screens: the backend slice's `## Non-UI / Deferred Capabilities` row (AMB-1) hands the UI to this slice.

**Already settled and NOT reopened here:**

- Endpoints: `GET /videos?category=&cursor=&limit=` (not throttled) and `GET /videos/search?q=&category=&cursor=&limit=` (30 req / 60 s per client address, `q` trimmed 2–100). Unknown category slug → 404 `CATEGORY_NOT_FOUND` (`phase-07-home-search/TD-02`, `TD-07`).
- Ordering: home newest first; search lists title matches before channel-only matches, then newest first; the search cursor is separate from the catalog cursor (`phase-07-home-search/TD-01`, `TD-05`).
- Search returns videos only, as `PublicVideoDto` pages (`phase-07-home-search/TD-04`).
- Load more: infinite-scroll sentinel with a "Show more" button shown only on error, on the home and search listings only. The subscriptions feed keeps its button (`phase-07-home-search/TD-06` + revision).
- BFF model, `upstream` typed client, `clientForwardingHeaders` + `TRUSTED_PROXY_HOPS` behind the compose nginx proxy (PR #19), iron-session session and `SessionProvider` (`phase-02-auth-frontend/TD-01..TD-06`).
- Grid card: `components/video/video-card.tsx` `variant="grid"` (Figma VideoCard `149:650`, phase 06 FE).

---

## TD-01: App Shell Composition

**Scope:** Frontend

**Capability:** Transversal — covers: Header/navbar com logo, barra de busca, botão de login/avatar e navegação; Layout responsivo para dispositivos móveis

**Context:** Figma draws TopNav + a 256 px SideNav on browse pages (Home `143:948`, Channel, My videos), TopNav without SideNav on the watch page (`152:2219`), and no shell on auth pages. Today `app/layout.tsx` renders a client `HeaderStrip` that hides itself through an `AUTH_ROUTES` pathname list. How the shell is composed decides which components are server or client, and how pages opt in or out of the SideNav.

**Options:**

### Option A: Nested route-group layouts under the one root layout
- The root layout keeps `<html>`, `<body>` and `SessionProvider`. `app/(browse)/layout.tsx` renders TopNav + SideNav for `/`, `/search` and `/subscriptions` (URLs unchanged). `app/watch/layout.tsx` renders TopNav only, with the SideNav as a drawer. `(auth)` renders no shell.
- **Pros:** no pathname lists. The shell is a server component with small client islands (search form, menu toggles). The layout persists across navigation inside a group, and there is no full reload because there is still a single root layout.
- **Cons:** moves `app/subscriptions` under `(browse)` and removes `HeaderStrip`, so some churn in existing files and tests.

### Option B: One client `AppShell` in the root layout, switched by `usePathname`
- Extend the current `HeaderStrip` approach: the shell reads the pathname and decides whether to show TopNav, SideNav or nothing.
- **Pros:** smallest change from today.
- **Cons:** route lists drift (`AUTH_ROUTES` already does). The whole shell becomes client code, and per-page variants (watch without SideNav) turn into more pathname branches.

### Option C: Separate root layouts per group
- Remove `app/layout.tsx` and give `(auth)`, `(browse)` and `watch` their own root layouts.
- **Pros:** full isolation per area.
- **Cons:** navigating between root layouts forces a full page reload (Next 16 route-groups caveat), for example login → home. It also duplicates fonts and the provider.

**Recommendation:** Option A — nested group layouts give each Figma area its own shell without pathname bookkeeping and keep the single root layout, so moving between areas stays a client navigation. The churn is limited to moving one route and deleting `HeaderStrip`.

**Decision:** A

---

## TD-02: Shell Data (SideNav Subscriptions and Account Panel)

**Scope:** Frontend

**Capability:** Header/navbar com logo, barra de busca, botão de login/avatar e navegação

**Context:** For a logged-in viewer, the SideNav lists subscribed channels, and the avatar opens an Account panel (Figma `150:1267`) showing the channel name, `@nickname`, Edit Channel and Sign Out. The session holds only `channelSlug`. `/me/subscriptions` and `/channels/me` exist upstream, and the API has no avatar images (initials are used, as in phase 06). Data in a shared shell runs on every page, and RSC cannot refresh an expired access token, because it cannot set cookies (Phase 05 follow-up).

**Options:**

### Option A: Layout RSC fetches both, streamed in Suspense
- `(browse)/layout.tsx` reads the first `/me/subscriptions` page and `/channels/me` server-side inside a Suspense boundary.
- **Pros:** server-rendered nav with no client waterfall.
- **Cons:** adds upstream calls to every hard load of every browse page. An expired access token gives a 401 the layout cannot recover from (no refresh in RSC), so the nav silently degrades to anonymous.

### Option B: Client fetch through the BFF after hydration
- The SideNav subscriptions block fetches `/api/me/subscriptions` (exists) on mount, with a skeleton. The Account panel fetches a new `/api/channels/me` BFF route when it opens. Both go through `withRefresh`.
- **Pros:** token expiry is handled by the existing single-flight refresh. The shell adds no latency to the page's HTML, and the account data is loaded only when the panel is opened.
- **Cons:** the subscriptions block appears after hydration (skeleton flash). One new BFF route.

### Option C: Store the channel name in the session; SideNav without a channel list
- Save the channel name at login. The SideNav links only to `/subscriptions`.
- **Pros:** zero extra calls.
- **Cons:** diverges from the Figma SideNav. The name goes stale after a channel rename until the next login.

**Recommendation:** Option B — the shell is on every page, so it should not tie each page's HTML to two more upstream calls or to RSC's inability to refresh tokens. The BFF path already has refresh and tests, and the skeleton is limited to one sidebar block.

**Decision:** B

**Revisions:**
- 2026-12-29 — The SideNav subscriptions block shows the first API page (cap ~7) plus a "Show all" link to `/subscriptions` when more exist, reusing `components/subscriptions/subscribed-channels.tsx` with a configurable title and a compact empty state; the TopNav avatar shows initials derived from `session.channelSlug` (no extra request), while the Account panel shows the real name/@nickname after its own fetch. Rationale: OQ-15 and OQ-16 resolved in /plan-resolve phase-07-home-search-frontend.

---

## TD-03: Responsive Navigation Strategy

**Scope:** Frontend

**Capability:** Transversal — covers: Layout responsivo para dispositivos móveis; Header/navbar com logo, barra de busca, botão de login/avatar e navegação

**Context:** Every Figma frame is 1440 px wide, so there is no mobile design. The TopNav (hamburger, logo, search field with mic, create "+", avatar) and the 256 px SideNav do not fit a phone, and the grid has 4 fixed 266 px columns. Without a defined behavior, each screen would invent its own breakpoints.

**Options:**

### Option A: Breakpoint-adaptive shell (inline sidebar on desktop, drawer below)
- From `lg` up, the SideNav is inline and the hamburger collapses or expands it (client state, not persisted). Below `lg` the SideNav becomes a left drawer opened by the hamburger. Below `md` the search field collapses into an icon that expands across the TopNav. The grid uses auto-fill columns with a minimum card width. The watch page uses the drawer at every width.
- **Pros:** follows the desktop Figma exactly and the common video-site convention on mobile. One `Sheet` primitive (shadcn, Radix Dialog) serves both the nav drawer and the Account panel.
- **Cons:** the nav renders in two modes (inline and drawer), which means more states to test.

### Option B: Drawer at every width
- The SideNav is never inline; the hamburger always opens it as an overlay.
- **Pros:** one behavior and the least code.
- **Cons:** contradicts the desktop Figma, which shows a persistent sidebar on every browse page.

### Option C: Bottom tab bar on mobile, sidebar on desktop
- Phones get a fixed bottom bar (Home, Subscriptions, Account), and desktop keeps the inline SideNav.
- **Pros:** thumb-friendly primary navigation.
- **Cons:** a component that exists nowhere in the design. It duplicates nav items, and it covers part of the infinite-scroll area and its error button.

**Recommendation:** Option A — it keeps the desktop Figma as drawn and needs only one new primitive, already required by the Account panel. Breakpoints are standard Tailwind (`md`, `lg`), so no new tokens are needed.

**Decision:** A

**Revisions:**
- 2026-12-29 — Responsive scope: the new shell, the home page, `/search`, `/watch/[publicId]` and `/subscriptions` are made responsive in this slice; the auth pages keep their current layout. From `lg` up the hamburger collapses the SideNav into an icon rail (Home/Subscriptions icons + short labels); the drawer below `lg` repeats the logo at its top. Rationale: AMB-1 and OQ-14 resolved in /plan-resolve phase-07-home-search-frontend.

---

## TD-04: Search Interaction and Results Route

**Scope:** Frontend

**Capability:** Barra de busca (pesquisa por título e canal)

**Context:** The TopNav search field is on every page, but Figma has no results frame. The backend throttles search to 30 requests per minute per client address and rejects `q` shorter than 2 or longer than 100 characters after trimming. The interaction decides how many requests one search costs, and what URL a result list has.

**Options:**

### Option A: Submit-only form → `/search?q=`
- Enter or the search button navigates to `/search?q=<term>`. The field is prefilled from `q` on that page (`useSearchParams` inside Suspense). The client mirrors the 2–100 trimmed rule and does not navigate with an inline hint when it fails. Results reuse the home grid. Search is not combined with a category chip in the UI this phase.
- **Pros:** one request per intent fits the throttle. The results URL can be shared and bookmarked, and back/forward work. It needs no new backend support.
- **Cons:** no live feedback while typing.

### Option B: Debounced search-as-you-type
- Typing updates `/search?q=` with `router.replace` after a short debounce.
- **Pros:** results appear while typing.
- **Cons:** a few words of typing use a meaningful share of the 30/min budget and can hit 429 mid-query. It causes one RSC render per pause, and history fills with partial terms unless every update replaces.

### Option C: Typeahead suggestions plus a results page
- A dropdown under the field lists matching titles as the user types; submit goes to the results page.
- **Pros:** familiar discovery aid.
- **Cons:** no suggest endpoint exists, and reusing `/videos/search` burns the same throttle as B. It adds a combobox, keyboard handling and its own tests.

**Recommendation:** Option A — the throttle and the 2-character minimum make a submit-driven search the only one that cannot hit 429 in normal use. A URL-addressed results page also fits the RSC first-page pattern (TD-05). `/search` mirrors the BFF and backend path names.

**Decision:** A

**Revisions:**
- 2026-12-29 — `/search` shows a heading with the searched term (e.g., "Results for “term”") above the results grid. Rationale: OQ-9 resolved in /plan-resolve phase-07-home-search-frontend.

---

## TD-05: Listing Data Loading for Home and Search

**Scope:** Frontend

**Capability:** Transversal — covers: Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação); Barra de busca (pesquisa por título e canal); Paginação ou scroll infinito nas listagens de vídeos

**Context:** Each listing needs a first page and then cursor pages. Server-side calls come from the Next server's single address. The catalog is not throttled, but search is limited per client address, so a search rendered server-side without the visitor's address would put every visitor into one shared 30/min bucket. Route handlers already forward the address (`clientForwardingHeaders`); RSC code has no `Request` and must read `headers()`. Category chips come from `GET /categories`, which rarely changes.

**Options:**

### Option A: RSC first page plus BFF routes for the next pages, forwarding the visitor address on both
- The page RSC fetches the first page with `cache: "no-store"`. For search, it forwards `X-Forwarded-For` built from `headers()` through the same `trustedClientAddress` rule. New `GET /api/videos` and `GET /api/videos/search` route handlers serve cursor pages with `clientForwardingHeaders`. Categories are fetched in RSC with time-based revalidation.
- **Pros:** the grid is in the initial HTML, as on `/subscriptions` (phase 06 FE TD-04). The search throttle stays per visitor on both paths, and the new routes follow the existing per-resource handler pattern and MSW tests.
- **Cons:** each listing has two fetch paths (RSC and BFF). A small helper is needed to build the forwarding headers from `headers()`.

### Option B: Client-only listings
- The page RSC renders the shell and chips; the grid fetches every page, including the first, from the BFF.
- **Pros:** one fetch path, and the throttle is naturally per visitor through the BFF.
- **Cons:** the first paint has no videos (spinner on the home page), which hurts LCP. Back navigation refetches.

### Option C: RSC first page plus a Server Action for the next pages
- The first page as in A; a Server Action returns the next page given a cursor.
- **Pros:** no new route handlers.
- **Cons:** breaks the project's strict-BFF convention (Route Handlers as the single integration surface, MSW-tested as functions). Server Actions are serialized POSTs, which suits mutations rather than reads. The action must still read `headers()` to forward the address.

**Recommendation:** Option A — it keeps the home grid in the server HTML, matches the established `/subscriptions` pattern, and forwards the visitor address on both paths so the search throttle never becomes a site-wide bucket. The extra helper is a few lines next to `clientForwardingHeaders`.

**Decision:** A

**Revisions:**
- 2026-12-29 — The home and search grids request `limit=24` per page (divisible by 2/3/4/6 columns; backend max is 50). Rationale: OQ-12 resolved in /plan-resolve phase-07-home-search-frontend.

---

## TD-06: Category Filter State

**Scope:** Frontend

**Capability:** Filtro de vídeos por categoria na home

**Context:** Figma draws a horizontally scrolling chip row above the grid ("All" plus labels). The labels must come from `GET /categories`: Figma's sample chips (Live, Mixes, Recently uploaded, Watched) are not seeded categories. Where the selected chip lives decides whether a filtered home can be shared or reloaded, and how the stale-slug 404 is handled.

**Options:**

### Option A: URL search param `/?category=<slug>`
- Chips are links; "All" is the bare `/`. The page RSC reads `searchParams` and fetches the filtered first page (TD-05 A). A 404 `CATEGORY_NOT_FOUND` redirects to `/` so a stale link drops its chip. The infinite list resets because its `key` changes.
- **Pros:** a filtered home can be shared, survives reload and works with back/forward. The first page is server-rendered, and it composes with TD-05 A without extra state.
- **Cons:** each chip click is a server round trip (RSC navigation) instead of a purely local switch.

### Option B: Client state
- Chips toggle local state, and the grid refetches through the BFF.
- **Pros:** instant switch with no navigation.
- **Cons:** a reload loses the filter, and it can't be shared. The filtered first page is client-only, which breaks TD-05's server first page, and the stale slug must be handled in client code.

**Recommendation:** Option A — the filter is part of what the page shows, so it belongs in the URL. It gives a server-rendered first page per category, and the redirect handles the backend's 404 contract in one place.

**Decision:** A

**Revisions:**
- 2026-12-29 — The chip strip scrolls horizontally with native scrolling and a fade on the right edge, without arrow buttons; the first chip is "All" in English and the other chips show category names as returned by `GET /categories`. Rationale: OQ-10 and OQ-11 resolved in /plan-resolve phase-07-home-search-frontend.

---

## TD-07: Infinite Scroll Mechanics

**Scope:** Frontend

**Capability:** Paginação ou scroll infinito nas listagens de vídeos

**Context:** `phase-07-home-search/TD-06` fixed the behavior: a sentinel loads automatically, and the "Show more" button appears only on error. Phase 06 already ships `components/subscriptions/use-load-more.ts` (cursor, append, in-flight guard, failure flag) for the manual button. What is open is how the sentinel triggers loads, and whether a data library takes over the list state.

**Options:**

### Option A: Shared hook from `useLoadMore` plus a native `IntersectionObserver` sentinel
- Move the hook to `hooks/` as a generic cursor list. Add a sentinel component that calls `loadMore` when it intersects, using a `rootMargin` so the next page loads before the bottom is reached. It stops when `next_cursor` is null and shows the error button when `failed`. The subscriptions feed keeps using the same hook with its button.
- **Pros:** reuses tested logic; no dependency.
- **Cons:** a few lines of hand-written observer code. Loaded pages are not restored after back navigation from the watch page (the list restarts at page 1).

### Option B: Same hook with `react-intersection-observer`
- `useInView` replaces the hand-written observer.
- **Pros:** a well-known hook that handles observer edge cases.
- **Cons:** a new dependency in exchange for very little code.

### Option C: TanStack Query `useInfiniteQuery`
- A query client provider in the root layout; listings become infinite queries seeded with the RSC first page.
- **Pros:** cache, request dedupe, and loaded pages restored on back navigation.
- **Cons:** a new global dependency and provider for two lists. It needs hydration plumbing for the RSC first page, and it diverges from the hooks used in phase 05/06.

**Recommendation:** Option A — the existing hook already covers the cursor and in-flight logic, and native `IntersectionObserver` adds no dependency. Losing pages on back navigation is acceptable for this phase, and TanStack Query is the upgrade path if that becomes a complaint.

**Decision:** A

---

## Decisions Summary

| ID | Scope | Decision | Recommendation | Choice |
|----|-------|----------|---------------|--------|
| TD-01 | Frontend | App Shell Composition | A — nested route-group layouts under one root layout | A |
| TD-02 | Frontend | Shell Data (SideNav Subscriptions and Account Panel) | B — client fetch through the BFF after hydration | B |
| TD-03 | Frontend | Responsive Navigation Strategy | A — inline sidebar from `lg`, drawer below, collapsible search below `md` | A |
| TD-04 | Frontend | Search Interaction and Results Route | A — submit-only form → `/search?q=` | A |
| TD-05 | Frontend | Listing Data Loading for Home and Search | A — RSC first page + BFF next pages, visitor address forwarded on both | A |
| TD-06 | Frontend | Category Filter State | A — URL param `/?category=`, stale slug redirects to `/` | A |
| TD-07 | Frontend | Infinite Scroll Mechanics | A — shared hook + native `IntersectionObserver` sentinel | A |

---

## Notes for downstream pipeline

- **Figma nodes (file `Wa3MJdwiXSgQW2VqZ9q4Zu`):**
  - Home `143:948`: TopNav `147:563`, SideNav `152:1499`, category TabMenu `143:1150`, grid `149:710`, loader `149:1185`.
  - Left Menu `150:959`.
  - Account User Menu `150:1267`: Aside panel `150:1373` with overlay.
  - Watch page `152:2219`: TopNav, no SideNav.
  - There is no search-results frame and no mobile frame. `/screen-inventory` should treat the results page as the home grid without chips, and the mobile states as derived from TD-03.
- **Shell links without a destination in `next-frontend`:**
  - SideNav "Your videos" (studio list, Phase 03/04 FE not built) and "Liked videos" (no liked-videos endpoint exists).
  - Account panel "Edit Channel" (channel settings page not built).
  - TopNav "+" create (upload page not built).
  - Mic button: voice search is not in any capability.
  - Channel names in cards and SideNav point to `/channels/[nickname]`, which has no page (known since phase 06 FE).
  - Whether these render hidden, disabled or as links is a `/screen-inventory` decision; do not build those pages here.
- **TD-02 B adds one BFF route** (`GET /api/channels/me`). **TD-05 A adds two** (`GET /api/videos`, `GET /api/videos/search`) plus a helper that builds the forwarding headers from `headers()` next to `lib/api/forwarding.ts`. **TD-03 A needs** `npx shadcn@latest add sheet`.
- **TD-01 A removes** `components/layout/header-strip.tsx` and moves `app/subscriptions/` under `app/(browse)/` (URL unchanged).
- **Open follow-ups touched but not decided here:**
  - `next-frontend/CLAUDE.md` still says the Next container publishes host port 3001; it is now the nginx proxy (PR #19). This is a user edit.
  - The logout route and `lib/auth/refresh.ts` don't forward the client address.
  - RSC token refresh via `proxy.ts` (Phase 05 follow-up; it is the reason for TD-02's recommendation).
- **Out of this slice:** main-flow tests and the production environment/deploy belong to the third Phase 07 slice.

Sources consulted during research:

- [Next.js 16 — `useSearchParams`](https://github.com/vercel/next.js/blob/v16.2.9/docs/01-app/03-api-reference/04-functions/use-search-params.mdx): a client component reading search params needs a Suspense boundary when the route is prerendered (TD-04 prefilled field).
- [Next.js 16 — Project structure: multiple root layouts / route groups caveats](https://github.com/vercel/next.js/blob/v16.2.9/docs/01-app/01-getting-started/02-project-structure.mdx): navigating between different root layouts triggers a full page reload (TD-01 Option C).
- Figma `Wa3MJdwiXSgQW2VqZ9q4Zu` metadata and screenshots of Home `143:948` and Account User Menu `150:1267`.
- `docs/decisions/technical-decisions-phase-07-home-search.md` (backend slice, decided): contracts consumed as constraints.
- `docs/decisions/technical-decisions-phase-06-social-interactions-frontend.md`, `…phase-05-video-watch-frontend.md`, `…phase-02-auth-frontend.md`, `…next-frontend-*.md`: inherited frontend decisions.
- `next-frontend/app/layout.tsx`, `components/layout/header-strip.tsx`, `components/subscriptions/use-load-more.ts`, `app/subscriptions/{page,data}.ts(x)`, `lib/api/forwarding.ts`, `lib/auth/session.ts`, `nestjs-project/openapi.json`: current shell, load-more, forwarding and session patterns.
