---
scope_type: phase
related_phases: [6]
status: decided
date: 2026-12-03
scope_description: "Frontend slice of Phase 06 (social interactions): the complete UI for likes/dislikes on videos and comments, the comment thread (list, post, reply, delete), the subscribe button with subscriber count, and the subscribed-channels area. Every backend contract it consumes is settled in phase-06-social-interactions/TD-01..TD-09 (merged into dev, PR #8) and is NOT reopened here."
covers_capabilities:
  - "Interface completa de comentários, likes e inscrições"
depends_on_slices: [phase-06-social-interactions]
---

# Technical Decisions — Phase 06 Frontend (Social Interactions UI)

_Subprojects in scope:_

- `next-frontend/` — primary subproject. Owns the reaction buttons (video and comment), the comment section on `/watch/[publicId]` (list, post, reply, delete, show more, lazy replies), the subscribe button with subscriber count, the subscribed-channels area screen, and the BFF Route Handlers the browser calls for these reads and writes. Covered by TD-01..TD-05.
- `nestjs-project/` — **no open decision in this document.** Every endpoint the UI consumes already exists and is exported in `openapi.json` by the sibling slice `phase-06-social-interactions` (merged into `dev`, PR #8): `PUT/DELETE /videos/{id}/reaction`, `GET/POST /videos/{id}/comments`, `GET /comments/{id}/replies`, `DELETE /comments/{id}`, `PUT/DELETE /comments/{id}/reaction`, `PUT/DELETE /channels/{nickname}/subscription`, `GET /me/subscriptions`, `GET /me/subscriptions/videos`; viewer state (`my_reaction`, `is_subscribed`) and counts (`like_count`, `comment_count`, `subscriber_count`) are embedded in `GET /videos/{id}` (phase-06-social-interactions/TD-08 A).

Inherited constraints (not reopened):

- Strict BFF — the browser only calls `next-frontend` Route Handlers; only the server talks to `API_URL` (next-frontend-config-base/TD-03 A).
- Mutations go through a Route Handler + client `fetch` (phase-02-auth-frontend/TD-05 A); token refresh is transparent in the BFF on an upstream 401, single-flight (`withRefresh`, phase-02-auth-frontend/TD-03 A); the session reaches client components through the RSC-rendered `SessionProvider` (phase-02-auth-frontend/TD-06 A); forms use `react-hook-form` + Zod (phase-02-auth-frontend/TD-04 A).
- The watch page is an uncached per-viewer RSC with Suspense-streamed secondary sections (phase-05-video-watch-frontend/TD-02 B).
- Typed upstream calls via `openapi-fetch` + `lib/api/contracts.ts` aliases (next-frontend-openapi-typing/TD-01 A, TD-04 A); MSW per-domain handlers typed via `paths` (next-frontend-msw-foundation/TD-01 B, next-frontend-openapi-typing/TD-05 A).
- Backend contracts: idempotent PUT/DELETE reactions returning `{ like_count, my_reaction }`, no public dislike count (phase-06-social-interactions/TD-03 A); one reply level (TD-04 A); roots newest-first + lazy replies, keyset cursors (TD-05 A); author-only soft delete, 1–2,000 chars, per-user throttle → 429 (TD-06 B); subscriptions list + feed computed on read with `PublicVideoDto` cards (TD-09 A).

---

## TD-01: Update Strategy for Social Mutations in the UI

**Scope:** Frontend

**Capability:** Interface completa de comentários, likes e inscrições

**Context:** Every social control is a write whose result changes what the viewer sees (like count, highlighted button, subscriber count, a new or removed comment). The watch page is server-rendered once per request; the client needs one rule for how a control reflects a write while it is in flight and after it settles, shared by video reactions, comment reactions, subscribe, comment post and comment delete. React 19's `useOptimistic` (must run inside `startTransition` or an Action, reverting automatically when the transition ends) is available in the installed React 19.2.

**Options:**

### Option A: Optimistic everywhere
- Every control seeds local state from the RSC props and applies the expected result immediately via `useOptimistic`; the BFF response then becomes the real state, and an error reverts it.
- **Pros:** instant feedback on all controls; one pattern.
- **Cons:** a posted comment has no server id, `created_at` or author fields until the response, so it must be faked and later swapped; a throttled (429) or rejected comment visibly appears and then disappears.

### Option B: Server-confirmed everywhere
- Each control shows a pending state (disabled + spinner) until the BFF answers, then applies the response values.
- **Pros:** never shows a state the server did not accept; simplest to test.
- **Cons:** likes and subscribe feel laggy (a round trip through BFF + API per click); double-clicks need explicit guarding anyway.

### Option C: Optimistic toggles, server-confirmed comment writes
- Reactions (video and comment) and subscribe use `useOptimistic` and reconcile with the response (`like_count`/`my_reaction`, subscription state); comment post and delete wait for the BFF response, then insert the returned `CommentDto` at the top of the list or remove/placeholder the item.
- **Pros:** instant feedback where the result is fully predictable; idempotent PUT/DELETE (backend TD-03 A) makes "last click wins" safe under rapid toggling; comment writes never show a fake comment or flash on 429/validation errors.
- **Cons:** two patterns to document; subscriber count shown optimistically is a ±1 estimate until the response arrives.

### Option D: Re-render the page after each write (`router.refresh()`)
- Each control awaits the BFF write, then calls `router.refresh()` so the RSC re-fetches `GET /videos/{id}` and the comment page.
- **Pros:** no client-side state reconciliation; server is the single source of truth.
- **Cons:** each click re-runs the whole uncached watch page (detail, stream URL, comments, suggestions); loses loaded "show more" pages and expanded replies; slowest option.

**Recommendation:** Option C — the toggles' results are fully determined by the click and the backend's idempotent PUT/DELETE contract, so optimistic updates are safe there, while comment writes carry server-generated fields (id, timestamps, author) and can be throttled (429), so confirming them avoids faking data or flashing rejected comments.

**Decision:** C (optimistic toggles, server-confirmed comment writes)

**Renders in:** frontend-runtime

**Libraries:** —

**Revisions:**
- 2026-12-04 — Undrawn states derived from existing tokens: an active like/dislike shows the filled icon with `aria-pressed="true"`; subscribed state is the secondary Button labelled "Subscribed"; the comment form reveals Cancel/Comment buttons on focus, Comment stays disabled while the trimmed body is empty or over 2,000 characters, and a character counter appears near the limit; a 429 shows the inline message "You're commenting too fast — try again in a moment."; empty states are muted text ("No comments yet", "You're not subscribed to any channel yet", "No videos yet"). Rationale: OQ-7 resolved in /plan-resolve phase-06-social-interactions-frontend — Figma draws none of these states.
- 2026-12-04 — The comments header count updates locally (+1/−1) once the server confirms a post or delete of a root or reply (matching phase-06-social-interactions/TD-02 revision semantics) and renders as a full number via `Intl.NumberFormat('en')` with singular/plural ("1 Comment", "4,256 Comments"), unlike the compact like/subscriber counts. Rationale: OQ-9 resolved in /plan-resolve phase-06-social-interactions-frontend.

---

## TD-02: Comment Section Loading and Pagination

**Scope:** Frontend

**Capability:** Interface completa de comentários, likes e inscrições

**Context:** The comment section is a keyset-paginated list of roots (newest first) with lazily loaded replies (backend TD-05 A), and each item carries viewer state (`my_reaction`), so reads must forward the viewer's bearer. The watch page already streams the suggestions sidebar behind Suspense (phase-05-video-watch-frontend/TD-02 B); the question is where the first page and the following pages/replies are fetched and what triggers "more".

**Options:**

### Option A: First page in RSC (streamed), further pages and replies via BFF + "Show more" buttons
- A Suspense-wrapped server component fetches the first page of roots with the session bearer and hands it to a client list; "Show more comments" and "N replies" call BFF GET Route Handlers with the cursor.
- **Pros:** first comments render with the page (no client waterfall), consistent with the suggestions pattern; explicit buttons are accessible and easy to test with Playwright/MSW.
- **Cons:** two fetch paths for the same resource (RSC for page 1, BFF for the rest) — must share the DTO→view mapping.

### Option B: Fully client-fetched via BFF
- The client component fetches page 1 on mount and every following page/replies through the same BFF GET Route Handlers.
- **Pros:** one fetch path; the section never delays the RSC response.
- **Cons:** comments appear only after hydration + a round trip; adds a loading state to the main content; worse for slow devices.

### Option C: As A, with infinite scroll instead of buttons
- Same split as A, but the next root page loads when a sentinel near the end of the list enters the viewport (`IntersectionObserver`); replies stay on an explicit toggle.
- **Pros:** fewer clicks on long threads.
- **Cons:** keyboard/screen-reader users get no explicit control; flakier to test; the comment section sits above nothing else only on mobile layouts — on desktop the sidebar shares the scroll.

**Recommendation:** Option A — it reuses the streamed-RSC pattern already adopted for the watch page, shows comments without a client waterfall, and explicit "Show more"/"N replies" buttons match the keyset + lazy-replies contract one request per click.

**Decision:** A (first page in streamed RSC, BFF + "Show more"/"N replies" buttons)

**Libraries:** —

**Revisions:**
- 2026-12-04 — Undrawn comment pieces follow a simple YouTube-like pattern built from existing primitives: replies render indented under their root with the same comment item and a 24 px avatar; a text button "N replies" with a chevron expands/collapses (lazy-loading on first expand); "Show more comments" is a ghost Button at the end of the roots list; the author sees a "Delete" text button in the actions row that opens a confirm dialog; a soft-deleted root renders "Comment deleted" in muted text and keeps its replies. Rationale: OQ-6 resolved in /plan-resolve phase-06-social-interactions-frontend — Figma draws none of these pieces.
- 2026-12-04 — While the video's `processing_status` is not `ready` (owner viewing their own draft), the like/dislike group and the whole comments section are not rendered (reactions and comments would return 409 `VIDEO_NOT_READY`); Subscribe and the subscriber count stay, since they concern the channel. Rationale: AMB-1 resolved in /plan-resolve phase-06-social-interactions-frontend.

---

## TD-03: Anonymous Viewer Interaction and Return to the Page After Login

**Scope:** Frontend

**Capability:** Interface completa de comentários, likes e inscrições

**Context:** Anonymous users can watch freely, but reacting, commenting and subscribing require authentication (project overview). The UI needs one behavior for every social control when there is no session, and today `login-form.tsx` always lands on a fixed page (no return-to parameter), so a viewer who signs in to like a video loses the video. This couples the login page/form with every social control.

**Options:**

### Option A: Controls stay visible; activating one goes to `/login?next=<current path>`
- Like/dislike, subscribe and the comment box render normally; for anonymous viewers they link to `/login?next=…`; the login form redirects to `next` after success, accepting only same-origin relative paths (starts with `/`, not `//`) to avoid an open redirect.
- **Pros:** one rule for all controls; counts stay visible; the viewer comes back to the same video; small change to the existing login form.
- **Cons:** a full navigation away from the video (playback position is lost).

### Option B: Inline sign-in prompt
- Activating a control opens a small popover/dialog ("Sign in to like this video") with a "Sign in" link carrying the same `next` parameter.
- **Pros:** explains why sign-in is needed before navigating; viewer can dismiss and keep watching.
- **Cons:** a new popover primitive and per-control copy; still needs the `next` handling of Option A; more UI surface to test.

### Option C: Hide or disable controls for anonymous viewers
- Buttons are disabled (with a tooltip) and the comment box is replaced by a "Sign in to comment" link.
- **Pros:** no accidental navigation.
- **Cons:** disabled buttons are poorly discoverable and not focusable for screen readers; still needs a login link with return-to for the comment box.

**Recommendation:** Option A — it gives every control the same behavior with the least new UI, and the `next` return-to (restricted to relative paths) is needed by any option; Option B can be layered on later as a revision if the Figma inventory shows a sign-in prompt.

**Decision:** A (visible controls → `/login?next=`, relative paths only)

**Libraries:** —

**Revisions:**
- 2026-12-04 — For an anonymous viewer the comment input row shows a generic avatar and replaces the field with a "Sign in to comment" link to `/login?next=<current path>`. Rationale: OQ-8 resolved in /plan-resolve phase-06-social-interactions-frontend.
- 2026-12-04 — The channel owner (`session.channelSlug === video.channel.nickname`, the same check used for Download) does not see the Subscribe button on their own video — self-subscription returns 409 `SELF_SUBSCRIPTION_NOT_ALLOWED` — while the subscriber count stays visible. Rationale: AMB-2 resolved in /plan-resolve phase-06-social-interactions-frontend.

---

## TD-04: Subscriptions Area Route, Access Guard and Rendering

**Scope:** Frontend

**Capability:** Interface completa de comentários, likes e inscrições

**Context:** The subscribed-channels area (`GET /me/subscriptions` + `GET /me/subscriptions/videos`, backend TD-09 A) is the app's first page that exists only for signed-in users. No route guard exists yet (`proxy.ts` is absent; a "refresh the token before RSC render via `proxy.ts`" follow-up is open from Phase 05). Next 16 documents `proxy.ts` for optimistic cookie-only checks, with the authoritative check kept near the data.

**Options:**

### Option A: `/subscriptions` RSC with a page-level guard
- The page reads the session; without one it calls `redirect('/login?next=/subscriptions')`. Channels list and first feed page are fetched server-side with the bearer; further feed pages use a BFF GET Route Handler + "Show more" (same as TD-02 A). An upstream 401 (expired token, RSC cannot refresh) is handled like no session.
- **Pros:** no new infrastructure for one protected page; the check sits next to the data it protects; consistent with the watch page.
- **Cons:** each future protected page repeats the guard (a small helper limits this).

### Option B: `proxy.ts` optimistic guard + page-level check
- A `proxy.ts` matcher for protected paths decrypts the iron-session cookie and redirects anonymous requests before rendering; the page still handles an upstream 401.
- **Pros:** central list of protected routes; the same file can later host the open token-refresh follow-up.
- **Cons:** introduces `proxy.ts` for a single route; iron-session decryption must run in the proxy runtime; two places to keep in sync; the refresh follow-up is a separate scope.

### Option C: Client-rendered page through the BFF
- A client component checks the `SessionProvider` state, redirects on the client, and loads channels and feed through BFF GET Route Handlers.
- **Pros:** single fetch path.
- **Cons:** flash of empty/redirect content; protected data loads after hydration; diverges from the RSC-first pattern of the app.

**Recommendation:** Option A — one protected page does not justify new proxy infrastructure, and a page-level guard keeps the check next to the data; Option B remains the natural home when the RSC token-refresh follow-up is taken up.

**Decision:** A (`/subscriptions` RSC with page-level guard)

**Libraries:** —

**Revisions:**
- 2026-12-04 — The followed-channels list renders its first page server-side; when a next cursor exists a "Show more channels" ghost Button loads further pages through a BFF GET Route Handler (same pattern as the feed). Rationale: OQ-10 resolved in /plan-resolve phase-06-social-interactions-frontend.
- 2026-12-04 — The feed grid uses a new "grid" variant of `components/video/video-card.tsx` (vertical card, 40 px initials channel avatar, channel name, meta line) that keeps the duration badge for consistency with the list variant. Rationale: OQ-11 resolved in /plan-resolve phase-06-social-interactions-frontend.
- 2026-12-04 — Channel names keep linking to `/channels/[nickname]` (channel rows on `/subscriptions` and the video author), resolving to 404 until a Phase 04 frontend slice ships the public channel page — known gap, same as phase-05-video-watch-frontend/TD-02 revision. Rationale: OQ-12 resolved in /plan-resolve phase-06-social-interactions-frontend.
- 2026-12-04 — Entry point: `app/layout.tsx` gains a minimal header strip with the StreamTube logo (link to `/`) and, for signed-in users, a "Subscriptions" link to `/subscriptions`; the full TopNav/SideNav stays with Phase 07 ("navegação geral"). Rationale: OQ-13 resolved in /plan-resolve phase-06-social-interactions-frontend.

---

## TD-05: BFF Route Handler Surface for Social Endpoints

**Scope:** Frontend

**Capability:** Interface completa de comentários, likes e inscrições

**Context:** About ten upstream operations must be reachable from the browser (reads with viewer state, writes requiring auth). The existing BFF has one Route Handler per upstream operation; only `download` uses `withRefresh`, with ~20 lines of refresh plumbing that every authenticated social write would repeat. The Route Handler paths are a contract shared by client components, MSW handlers and tests.

**Options:**

### Option A: One Route Handler per upstream resource, mirroring its path, plus a shared forwarding helper
- `app/api/videos/[id]/reaction` (PUT/DELETE), `app/api/videos/[id]/comments` (GET/POST), `app/api/comments/[id]` (DELETE), `app/api/comments/[id]/replies` (GET), `app/api/comments/[id]/reaction` (PUT/DELETE), `app/api/channels/[nickname]/subscription` (PUT/DELETE), `app/api/me/subscriptions/videos` (GET); each delegates to one helper that forwards the bearer, applies `withRefresh` and passes the error envelope through.
- **Pros:** same pattern as existing handlers; each handler typed per path via `openapi-fetch`; explicit allowlist of what the browser can reach; per-handler integration tests.
- **Cons:** more files (thin handlers).

### Option B: Catch-all proxy `app/api/[...path]` with an allowlist
- One handler forwards any allowlisted method+path to the API with the bearer and refresh.
- **Pros:** one file; new endpoints need only an allowlist entry.
- **Cons:** loses per-path typing (`openapi-fetch` needs literal paths); allowlist becomes a security-critical string table; diverges from every existing BFF handler and its tests.

**Recommendation:** Option A — it keeps the established typed, per-path BFF pattern and explicit browser-reachable surface, and the shared helper removes the refresh boilerplate that is the only real cost of the per-route approach.

**Decision:** A (per-resource Route Handlers + shared forwarding helper)

**Libraries:** —

---

## Decisions Summary

| ID | Scope | Decision | Recommendation | Choice |
|----|-------|----------|---------------|--------|
| TD-01 | Frontend | Update strategy for social mutations in the UI | C — optimistic toggles, server-confirmed comment writes | C |
| TD-02 | Frontend | Comment section loading and pagination | A — first page in streamed RSC, BFF + "Show more" for the rest | A |
| TD-03 | Frontend | Anonymous viewer interaction and return to the page after login | A — visible controls → `/login?next=` (relative-only) | A |
| TD-04 | Frontend | Subscriptions area route, access guard and rendering | A — `/subscriptions` RSC with page-level guard | A |
| TD-05 | Frontend | BFF Route Handler surface for social endpoints | A — per-resource handlers + shared forwarding helper | A |

---

## Notes for downstream pipeline

- **Public channel page does not exist in `next-frontend`.** The Phase 04 capability "Página pública do canal com informações e listagem de vídeos" has only its backend slice; `components/video/video-info.tsx` already links to `/channels/[nickname]`, which has no page. The backend-owned bullet "Contagem de inscritos na página do canal" therefore has no frontend surface in this slice beyond the watch page's channel block (`subscriber_count` + subscribe button from `VideoDetail.channel`). Building the channel page belongs to a Phase 04 frontend slice — flag at `/plan-context`/`/plan-validate`, do not absorb silently.
- **No global navigation exists** (`app/layout.tsx` renders only `SessionProvider` + children). How the viewer reaches `/subscriptions` (header link, sidebar) is a UI question for `/screen-inventory` against Figma `Wa3MJdwiXSgQW2VqZ9q4Zu`, not a TD.
- **TD-03 changes the login form** (`components/auth/login-form.tsx`, `app/(auth)/login/page.tsx`): read `next`, validate it as a relative path, redirect there after success. Signup/confirm flows keep their current landing.
- **TD-01 + TD-05 compose:** idempotent PUT/DELETE make `withRefresh`'s replay after a 401 safe for optimistic toggles; comment POST is not idempotent, but `withRefresh` only replays after a 401 (request rejected before any write), so a replayed POST cannot duplicate a comment.
- **Open follow-ups touched but not decided here:** RSC token refresh via `proxy.ts` (Phase 05 follow-up; relates to TD-04 B); comment throttle counts failed attempts (backend follow-up from PR #8 review).

Sources consulted during research:

- [Next.js 16 — Authentication guide, optimistic checks with Proxy](https://github.com/vercel/next.js/blob/v16.2.9/docs/01-app/02-guides/authentication.mdx) — `proxy.ts` for cookie-only optimistic redirects; authoritative checks near the data.
- [React — `useOptimistic`](https://github.com/reactjs/react.dev/blob/main/src/content/reference/react/useOptimistic.md) — setter must run inside `startTransition`/an Action; reverts when the transition settles.
- `docs/decisions/technical-decisions-phase-06-social-interactions.md` (backend slice, decided) — endpoint contracts consumed as constraints.
- `docs/decisions/technical-decisions-phase-02-auth-frontend.md`, `…phase-05-video-watch-frontend.md`, `…next-frontend-*.md` — inherited frontend decisions.
- `next-frontend/app/watch/[publicId]/{page,data}.ts(x)`, `app/api/videos/[id]/{views,download}/route.ts`, `lib/auth/refresh.ts`, `components/auth/login-form.tsx` — current BFF and page patterns.
