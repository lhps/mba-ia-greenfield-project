---
scope_type: phase
related_phases: [7]
status: decided
date: 2026-12-28
scope_description: "Backend slice of Phase 07 (home, search and finalization): the public home catalog with its ordering, the category filter, search by title and channel (matching engine, result shape, ranking and pagination), the load-more contract shared by video listings, and the abuse limits for these public reads. The cross-layer contracts the frontend slice will consume are decided here once."
covers_capabilities:
  - "Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)"
  - "Filtro de vídeos por categoria na home"
  - "Barra de busca (pesquisa por título e canal)"
  - "Paginação ou scroll infinito nas listagens de vídeos"
---

# Technical Decisions — Fase 07: Página Inicial e Busca (backend slice)

_Subprojects in scope:_

- `nestjs-project/` — primary subproject. Owns the public catalog read (home + category filter), the search read, the matching indexes/migration, and the throttling/input policy of these routes. Covered by TD-01..TD-07.
- `next-frontend/` — consumer of the cross-layer contracts decided here (TD-01, TD-02, TD-04, TD-05, TD-06). Its own UI choices (header/navbar, search-bar interaction, responsive layout) belong to the sibling frontend slice, which will declare `depends_on_slices: [phase-07-home-search]`. The third slice (production environment, deploy and main-flow tests) is also out of this document.

**Already settled and NOT reopened here:**

- Card shape: `PublicVideoDto` already carries thumbnail, title, channel `{nickname, name}`, `view_count`, `published_at` and duration — every field the grid bullet lists (PR #11).
- Public listing pagination: keyset cursor over `(published_at, public_id)`, opaque `next_cursor`, default 24 / max 50 (`phase-04-channel-management/TD-09`, Option C).
- Eligibility of public listings: published + public + ready only (`phase-04-channel-management/TD-04`).
- Category catalog: seeded `categories` table with stable slugs, `GET /categories` already public (`phase-04-channel-management/TD-01`).
- Error envelope (`phase-02-auth/TD-07`), validation library (`phase-02-auth/TD-06`), global `ThrottlerGuard` 10 req / 60 s per client IP with `trust proxy = 1` (`phase-02-auth/TD-08`, `phase-05-video-watch/TD-01` revision).

---

## TD-01: Home Catalog Ordering

**Scope:** Cross-layer

**Capability:** Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)

**Context:** The home grid needs a defined order over every eligible video. The order decides the pagination key (backend query + index) and what the frontend can promise on screen ("newest", "popular"). Both sides depend on it, and it must stay compatible with the inherited keyset cursor.

**Options:**

### Option A: Newest first (`published_at DESC, public_id DESC`)
- Reuses `VideoListingService.listPublicPage` unchanged with an "all channels" scope; the cursor is the inherited `(published_at, public_id)` one.
- **Pros:** zero new pagination code; stable pages (the key never changes after publish); a single index `(published_at, public_id)` serves it; same order as channel listing and subscriptions feed.
- **Cons:** popular videos sink as new uploads arrive; no discovery signal beyond recency.

### Option B: Most viewed first (`view_count DESC, published_at DESC, public_id DESC`)
- Same eligibility, ordered by the view counter (as the watch-page sidebar does in `phase-05-video-watch/TD-02`), keyset over the three-column tuple.
- **Pros:** surfaces popular content; consistent with the sidebar's ranking.
- **Cons:** `view_count` changes while the user scrolls, so keyset pages skip or repeat rows; new videos with 0 views are effectively invisible; a second cursor format to maintain.

### Option C: Trending score (views in a recent window)
- Rank by views received in the last N days, decayed by age.
- **Pros:** best discovery; balances new and popular.
- **Cons:** view events are not persisted — dedup lives in Redis (`phase-05-video-watch/TD-01`) and only the counter is stored — so it needs a new view-events table or a periodically materialized score; unstable pagination like B; far beyond the phase's needs.

**Recommendation:** Option A — the inherited keyset cursor only paginates correctly over an immutable key, and `published_at` is the only one available; it reuses the existing query, cursor and card, leaving popularity to the sidebar where no pagination is involved.

**Decision:** A (newest first, inherited cursor)

**Libraries:** —

---

## TD-02: Catalog Endpoint Contract for Home, Category Filter and Search

**Scope:** Cross-layer

**Capability:** Transversal — covers: "Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)", "Filtro de vídeos por categoria na home", "Barra de busca (pesquisa por título e canal)"

**Context:** Home, category filter and search all return pages of `PublicVideoDto`. How they are exposed (routes, query params, how an unknown category slug behaves, whether search can be combined with a category) is the contract the BFF route handlers, MSW handlers and generated OpenAPI types are built against.

**Options:**

### Option A: One route — `GET /videos?category=<slug>&q=<text>&cursor=&limit=`
- A single public listing endpoint; `category` and `q` are optional and combinable; no params = home.
- **Pros:** one DTO, one BFF handler, one MSW handler; category chips stay active while searching for free.
- **Cons:** the route's ordering changes with `q` (TD-05), so the cursor must encode which order produced it; one controller method mixes two concerns.

### Option B: Two routes — `GET /videos?category=` (catalog) and `GET /videos/search?q=&category=` (search)
- The catalog route serves home and the category filter with the inherited cursor; search has its own route, its own ordering and its own cursor (TD-05); both accept `category`.
- **Pros:** each route has one ordering and one cursor format; search can carry its own throttle (TD-07) and validation (`q` required) declaratively; OpenAPI documents two clear contracts.
- **Cons:** two BFF handlers and two MSW handlers; `search` must be declared before `:id` in the videos controller.

### Option C: Category as a path — `GET /categories/:slug/videos` + `GET /search?q=`
- Category listing hangs off the categories resource; home is `GET /videos`; search is top-level.
- **Pros:** RESTful resource nesting; unknown slug naturally maps to 404.
- **Cons:** three routes for one card list; "search within a category" needs yet another param shape; the categories module would own a video listing (SRP breach — videos own video reads).

**Recommendation:** Option B — each route keeps one ordering and one cursor (catalog reuses `phase-04-channel-management/TD-09` as-is) and search gets its own required `q`, throttle and docs; an unknown `category` slug returns 404 `CATEGORY_NOT_FOUND` on both routes so the frontend can drop a stale chip instead of rendering a misleading empty grid.

**Decision:** B (`GET /videos?category=` + `GET /videos/search?q=&category=`; unknown slug 404 `CATEGORY_NOT_FOUND`)

**Libraries:** —

---

## TD-03: Search Matching Engine

**Scope:** Backend

**Capability:** Barra de busca (pesquisa por título e canal)

**Context:** Search must match video titles and channel names/nicknames, with Portuguese content (accents: "educação", "música") and users typing partial words. The engine decides the migration (extensions, indexes, generated columns), the query, and whether new infrastructure joins the stack. PostgreSQL 17 is the only datastore in play for reads.

**Options:**

### Option A: Trigram substring match — `pg_trgm` + `unaccent`, GIN indexes
- `ILIKE '%term%'` over `immutable_unaccent(lower(title))` and over channel `name`/`nickname`, each backed by a GIN `gin_trgm_ops` expression index (PostgreSQL 17 `pg_trgm` GIN indexes support `LIKE`/`ILIKE`). `unaccent` is not immutable, so an `IMMUTABLE` SQL wrapper is required for the index expression.
- **Pros:** partial words match ("prog" → "Programação"); accent- and case-insensitive; channel matches use their own table's index (no denormalization); both extensions ship in the official `postgres:17` image.
- **Cons:** no stemming or relevance score built in (ordering decided in TD-05); very short terms (< 3 chars) cannot use trigrams efficiently.

### Option B: PostgreSQL full-text search — weighted `tsvector` + `websearch_to_tsquery`
- A stored generated `tsvector` (`portuguese` config + `unaccent`) on videos with `setweight` for title; rank with `ts_rank`; channel names need either a denormalized copy on `videos` (kept in sync on rename) or a second vector on `channels`.
- **Pros:** stemming ("vídeos" ↔ "vídeo"), multi-word queries, real relevance ranking.
- **Cons:** no partial-word matching without `:*` prefix rewriting of user input; a generated column cannot reference `channels`, so channel-name search needs a sync path on channel rename (`phase-04-channel-management/TD-11`); a float rank complicates keyset pagination (TD-05).

### Option C: External search engine (Meilisearch / OpenSearch)
- New container indexing videos and channels; the API queries it and hydrates cards from PostgreSQL.
- **Pros:** typo tolerance, instant prefix search, relevance tuning out of the box.
- **Cons:** a new stateful service in compose, prod deploy and tests; an indexing pipeline for every publish/edit/visibility change/rename; eventual consistency with the read-access rules of `phase-04-channel-management/TD-04`.

**Recommendation:** Option A — titles and channel names are short strings where partial, accent-insensitive substring matching is what users expect from a search bar, and it lives in one migration on the existing PostgreSQL with no sync path for channel renames; stemming (B) and typo tolerance (C) don't justify their sync and infra cost at this catalog size.

**Decision:** A (`pg_trgm` + `unaccent` substring match, GIN indexes)

**Libraries:** —

---

## TD-04: Search Result Shape

**Scope:** Cross-layer

**Capability:** Barra de busca (pesquisa por título e canal)

**Context:** "Pesquisa por título e canal" can mean videos found through their title or their channel, or channels as results of their own. The answer defines the response DTO and what the results page renders.

**Options:**

### Option A: Videos only — a video matches by its title OR its channel's name/nickname
- The response is the same `PublicVideoPageDto` the catalog uses; searching a channel name lists that channel's public videos.
- **Pros:** reuses the card, DTO, grid and pagination end to end; every result links to a page that exists (`/watch/[publicId]`).
- **Cons:** a channel with no public videos cannot be found; no "channel card" at the top of results.

### Option B: Mixed — matching channels block (top N) + video list
- First page carries `channels: PublicChannelSummary[]` (top 3) plus the video page; later pages only videos.
- **Pros:** YouTube-like; channels are first-class results.
- **Cons:** a channel result needs a public channel page to link to, and the frontend for it was never built (deferred from Phase 04 FE, see `phase-06-social-interactions-frontend` DG-1); a new DTO and a first-page-only field complicate the BFF and cursor.

### Option C: Typed search — `type=videos|channels` tabs
- Two independent result lists switched by a param.
- **Pros:** clean separation; each list paginates on its own.
- **Cons:** same missing channel page as B; two list UIs for one search bar.

**Recommendation:** Option A — it satisfies "título e canal" with the existing card and pagination, and every result is clickable today; channel results (B) should arrive together with the public channel page, not before it.

**Decision:** A (videos only, matched by title or channel)

**Libraries:** —

---

## TD-05: Search Ordering and Pagination

**Scope:** Cross-layer

**Capability:** Transversal — covers: "Barra de busca (pesquisa por título e canal)", "Paginação ou scroll infinito nas listagens de vídeos"

**Context:** Search results need an order that puts the most relevant cards first and a pagination that matches the inherited keyset convention for public listings (no duplicates while the user loads more). Depends on TD-03 (what kind of score exists) and TD-04 (videos only vs mixed).

**Options:**

### Option A: Pure recency — `published_at DESC, public_id DESC`, inherited cursor
- Matching is only a filter; order and cursor are the catalog's.
- **Pros:** zero new pagination code; stable pages.
- **Cons:** a video whose title matches exactly can land below many videos that matched only through their channel name.

### Option B: Tiered recency — title matches first, then channel-only matches; keyset over `(tier, published_at, public_id)`
- `tier` is an integer computed per row (0 = title matched, 1 = only the channel matched); within a tier, newest first. The cursor adds `tier` to the inherited tuple.
- **Pros:** the most obvious relevance signal (title hit) wins; the key is integers + timestamps, so keyset stays exact and stable; one small extension of the existing cursor.
- **Cons:** no finer relevance inside a tier; a second cursor format (search vs catalog).

### Option C: Similarity score with offset pagination
- Order by `word_similarity` (trigram) or `ts_rank` (FTS) and paginate with `page`/`limit`.
- **Pros:** finest-grained relevance.
- **Cons:** float scores are not safe keyset keys, so it falls back to offset — duplicates/skips while publishing happens and a second pagination style for public listings, contradicting `phase-04-channel-management/TD-09`.

**Recommendation:** Option B — it gives the title-over-channel relevance users expect while keeping keyset pagination exact, extending the inherited cursor by one integer instead of introducing offset pagination to public listings.

**Decision:** B (tiered recency, keyset `(tier, published_at, public_id)`)

**Libraries:** —

---

## TD-06: Load-More Contract for Video Listings

**Scope:** Cross-layer

**Capability:** Paginação ou scroll infinito nas listagens de vídeos

**Context:** The capability asks for pagination *or* infinite scroll. The keyset cursor (inherited) rules out numbered pages without a superseding decision, but how the grid asks for the next page is still open, and the backend page size / max limit must fit it. The Home Figma (`143:948`, "Main content" `2724:2139`) draws a loading indicator below the grid; the subscriptions feed (phase 06 FE) shipped a "Show more" button.

**Options:**

### Option A: Infinite scroll — sentinel auto-load, button as fallback
- An `IntersectionObserver` sentinel below the grid fetches `next_cursor` automatically; a "Show more" button appears only on fetch error. Page size stays at the inherited default (24).
- **Pros:** matches the Figma loading indicator and the capability wording; no extra backend work.
- **Cons:** a footer below the grid becomes hard to reach; needs care to avoid double-fetch (in-flight guard, as in phase 06 FE).

### Option B: Explicit "Show more" button everywhere
- Same as the subscriptions feed; the user clicks to append the next page.
- **Pros:** already implemented pattern; predictable; accessible by default.
- **Cons:** diverges from the Figma loading indicator; more clicks on a browse-heavy home page.

### Option C: Numbered pages
- Page links with totals.
- **Pros:** users can jump and share page N.
- **Cons:** requires offset pagination and `COUNT(*)` on public listings — supersedes `phase-04-channel-management/TD-09`; unstable while videos are published.

**Recommendation:** Option A — it is what the Figma draws and what the capability names, it needs nothing new from the backend beyond the inherited cursor, and the error-only button keeps a manual path; existing button-driven lists (subscriptions feed) may keep their button until the frontend slice decides whether to align them.

**Decision:** A (infinite scroll sentinel + error-only button)

**Libraries:** —

**Revisions:**
- 2026-12-28 — Scope of the contract: only the new home catalog and search listings adopt infinite scroll in this phase; the subscriptions feed keeps its "Show more" button (phase-06-social-interactions-frontend/TD-04 revision) and the channel listing keeps its current contract until its page exists. Rationale: AMB-2 resolved in /plan-resolve phase-07-home-search — the capability did not say which video listings it covers.

---

## TD-07: Abuse Limits for Catalog and Search Reads

**Scope:** Backend

**Capability:** Transversal — covers: "Barra de busca (pesquisa por título e canal)", "Paginação ou scroll infinito nas listagens de vídeos"

**Context:** The global `ThrottlerGuard` allows 10 requests / 60 s per client IP on every route without `@SkipThrottle()`. A home page with infinite scroll plus a few searches easily crosses it, returning 429 to legitimate users. Search is also the most expensive public read (trigram scans), so it needs input bounds. Phase 06 skipped the throttle on its cheap reads.

**Options:**

### Option A: Skip throttling on catalog and search; bound `q` length
- `@SkipThrottle()` on both routes, as phase 06 did for social reads; `q` trimmed, 2–100 chars.
- **Pros:** simplest; no 429 on normal browsing.
- **Cons:** search is left without any rate limit despite being the costliest read.

### Option B: Skip on catalog, dedicated throttler for search; bound `q` length
- Catalog skips throttling; search uses a named throttler (e.g., 30 req / 60 s per client IP, env-configurable like the phase-06 comment limits); `q` trimmed, 2–100 chars, otherwise 400.
- **Pros:** browsing is never throttled while search keeps a ceiling sized for submit-on-enter usage; per-route limit is declarative in `@nestjs/throttler` 6.
- **Cons:** one more env pair in schema + compose + `.env.example`; if the frontend later adds search-as-you-type, the limit must be revisited.

### Option C: Keep the global limit on both routes
- No change.
- **Pros:** zero work.
- **Cons:** 10 requests per minute breaks infinite scroll after a few pages — conflicts with TD-06.

**Recommendation:** Option B — catalog pages are cheap indexed keyset reads that infinite scroll calls often, while search is the costly read and deserves its own ceiling; bounding `q` also keeps 1–2 character terms (which trigrams cannot index) out of the database.

**Decision:** B (skip throttle on catalog; named search throttler 30 req / 60 s per client IP, env-configurable; `q` trimmed 2–100 chars)

**Libraries:** —

---

## Decisions Summary

| ID | Scope | Decision | Recommendation | Choice |
|----|-------|----------|---------------|--------|
| TD-01 | Cross-layer | Home catalog ordering | A — newest first, inherited cursor | A |
| TD-02 | Cross-layer | Catalog endpoint contract for home, category filter and search | B — `GET /videos?category=` + `GET /videos/search?q=&category=`, unknown slug 404 | B |
| TD-03 | Backend | Search matching engine | A — `pg_trgm` + `unaccent` substring match, GIN indexes | A |
| TD-04 | Cross-layer | Search result shape | A — videos only, matched by title or channel | A |
| TD-05 | Cross-layer | Search ordering and pagination | B — tiered recency, keyset `(tier, published_at, public_id)` | B |
| TD-06 | Cross-layer | Load-more contract for video listings | A — infinite scroll sentinel + error-only button | A |
| TD-07 | Backend | Abuse limits for catalog and search reads | B — skip on catalog, named throttler + `q` 2–100 on search | B |
