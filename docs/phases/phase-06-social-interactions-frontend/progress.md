# phase-06-social-interactions-frontend — Progress

**Status:** in_progress
**SIs:** 24/24 completed

### SI-06.0.1 — Infra: install batch shadcn primitives
- **Status:** completed
- **Tests:** no tests (Infra); tsc + lint pass
- **Observations:**
  - Port 3001 is held by another project's container (`edgedns-logto`), so `docker compose up` fails; npm/tsc/vitest run via `docker compose run --rm -T next-frontend …`. E2E will need 3001 freed.
  - shadcn 4.24.1 wrote `import { cn } from "cn"` and added an npm package `cn` to package.json; removed the package and pointed both files at `@/lib/utils`.
  - The alert-dialog install asked to overwrite `components/ui/button.tsx`; answered No so the project Button stays intact. `AlertDialogAction`/`AlertDialogCancel` default `size` changed from `"default"` (not a project Button size) to `"sm"`.
  - Reconciled with project tokens: radius `--radius-1/-1-5/-3`, `text-body-lg`/`text-body-md`/`text-h3`, `bg-input-background` + `border-border` on textarea; dropped the `dark:` background/aria overrides on the textarea in favour of the dual-mode tokens.

### SI-06.0.2 — Tests shadcn batch (alert-dialog, textarea)
- **Status:** completed
- **Tests:** 8 passing (alert-dialog 4, textarea 4)
- **Observations:** none

### SI-06.0.3 — Custom-ui: spinner.tsx
- **Status:** completed
- **Tests:** 5 passing (spinner.test.tsx)
- **Observations:**
  - Hand-written cva primitive (no shadcn registry entry): CSS border ring (`border-current border-t-transparent` + `animate-spin`, `motion-reduce:animate-none`), sizes sm/md/lg via spacing scale `size-4/6/8`, radius token `--radius-full`. Default size `md`.

### SI-06.0.4 — Custom-business simple group: filter-list-icon + thumb-down-icon + thumb-up-icon
- **Status:** completed
- **Tests:** no tests (icons not unit-tested per testing-guide § Icons)
- **Observations:**
  - Component nodes 165:2362/165:2350 returned "invalid node selection" via Figma MCP; SVGs pulled from their instances 165:2388 (thumb_up) and 165:2384 (thumb_down) instead — same paths, viewBox 0 0 24 24.
  - `filter-list-icon` uses the vector's own viewBox (0 0 13.6458 10.7628); centered via default preserveAspectRatio inside square `size-*` boxes.

### SI-06.0.5 — Custom-business simple group: reaction-buttons + subscribed-channels + subscription-feed
- **Status:** completed
- **Tests:** 13 passing (reaction-buttons 7, subscribed-channels 3, subscription-feed 3); tsc + lint pass
- **Observations:**
  - Composites take display-ready props (SuggestedVideos pattern); social API types arrive in SI-06.1.
  - Active reaction side highlighted with `aria-pressed:bg-accent` (no filled thumb icons exist).
  - Channel list heading "Channels" instead of contract's "Subscriptions" to avoid duplicating the page `<h1>`.
  - Feed uses current list VideoCard until the grid variant lands in SI-06.14a.
  - Lint caught `react/no-unescaped-entities` in `components/ui/__tests__/alert-dialog.test.tsx` (SI-06.0.2): `can't` → `can&apos;t` in JSX; assertion text unchanged.

### SI-06.1 — Sync do contrato OpenAPI e aliases sociais em `lib/api/contracts.ts`
- **Status:** completed
- **Tests:** no tests (pass-through aliases); tsc + lint pass; full Vitest 37 files / 176 tests green
- **Observations:**
  - `scripts/sync-openapi.sh` lives at repo root (not `next-frontend/scripts/`); run from repo root on the host.
  - Aliases added: `SetReactionDto`, `ReactionState`, `ReactionValue` (derived from `SetReactionDto["value"]`), `CreateCommentDto`, `Comment` (POST 201), `CommentPage`, `SubscriptionState`, `SubscribedChannelPage`, `SubscribedChannel` (item of the page), `PublicVideoPage`.
  - Regenerated `VideoDetail` broke `mocks/factories/videos.ts` (tsc TS2739 on `channel`). Minimal fix to satisfy the AC: `FIXTURE_CHANNEL` typed as `VideoDetail["channel"]` with `subscriber_count: 1250`, `is_subscribed: false`; base detail gets `like_count: 320`, `comment_count: 12`, `my_reaction: null`; draft builder zeroes both counts. Social trigger fixtures remain SI-06.2 scope.

### SI-06.2 — Handlers MSW sociais (`mocks/handlers/`)
- **Status:** completed
- **Tests:** no tests (exercised by SI-06.4..06.8 BFF integration tests); tsc + lint pass; full Vitest 37 files / 176 tests green. A throwaway sanity test (deleted) checked every reserved trigger end to end.
- **Observations:**
  - New: `mocks/handlers/comments.ts`, `mocks/factories/{comments,channels,errors}.ts`. Extended: `videos.ts` (PUT/DELETE reaction, `othervideo1`/`missingchan` details), `channels.ts` (subscription PUT/DELETE, `/me/subscriptions`, `/me/subscriptions/videos`), `auth.ts` (`no-subs@example.com` → `no-subs-access-token`), barrel.
  - Reserved triggers: videos `othervideo1` (other_channel, 9880 subs, 1200 likes, 4256 comments), `missingchan` (channel `missing-channel` → subscription 404 `CHANNEL_NOT_FOUND`); subscribing to `pixel_point` → 409 `SELF_SUBSCRIPTION_NOT_ALLOWED`; comment body `rate-limit-trigger` → 429 throttler body (no `error`); comment uuids `…0001` own/no replies, `…0002` own/1 reply, `…0003` other author/2 replies, `…0999` missing; cursors `cursor-roots-page-2`, `cursor-channels-page-2`, `cursor-feed-page-2` (any other cursor → 400 `VALIDATION_ERROR`). Pages: roots 6+3, channels 6+3, feed 8+4.
  - Deletes are stateful (spec: next read shows removed root / placeholder). `resetCommentFixtures()` runs in `mocks/setup.ts` afterEach. **In E2E the state lives as long as the dev server**: re-running watch-comments 1.4 needs a dev-server restart — handle when the E2E SI runs.
  - `POST /auth/refresh` still returns `new-fixture-access-token`, so a `no-subs` session loses its identity after a refresh (acceptable for fixtures).
  - No trigger for 409 `VIDEO_NOT_READY` on comment reactions — SI-06.6 test overrides with `server.use`.
  - Shared `errorEnvelope`/`unauthorizedEnvelope`/`validationEnvelope` in `mocks/factories/errors.ts`; `videos.ts` now uses it.
  - Gap for SI-06.14: `PublicVideoDto` (feed item) has **no channel field**, but subscriptions spec 1.2 expects the channel name on each feed card. Decide at SI-06.14.0 drift audit.
  - Formatting: the project has no Prettier dependency/config. `npx prettier` once reformatted existing files; reverted. New/edited files formatted with `--trailing-comma es5 --print-width 100`, which leaves the HEAD versions of most `mocks/` files unchanged (`auth.ts`/`channels.ts` are not consistent with it and were edited by hand).

### SI-06.3 — Helper de encaminhamento autenticado da BFF (`lib/api/forward-authed.ts`)
- **Status:** completed
- **Tests:** 11 passing (forward-authed.integration.test.ts); tsc + lint pass
- **Observations:**
  - API: `forwardAuthed(call)` / `forwardOptionalAuth(call)`, where `call(headers)` runs the typed `upstream` request with the headers of the current attempt; both return a `Response` with the upstream status. Success bodies and error bodies (domain envelope, throttler 429 body) pass through; empty bodies (204, bodiless errors) stay empty.
  - `forwardOptionalAuth` replays the read anonymously when the refresh fails (session already destroyed by `withRefresh`), instead of surfacing a 401 — keeps "no local 401" for optional-auth reads.
  - Tests must import `upstream`-using modules inside `beforeAll` (after MSW `server.listen`): openapi-fetch binds `globalThis.fetch` at `createClient` time. Same pattern as the download route test.

### SI-06.4 — BFF Route Handler: PUT/DELETE /api/videos/[id]/reaction
- **Status:** completed
- **Tests:** 12 passing (route.integration.test.ts); tsc + lint pass
- **Observations:**
  - PUT validates the body locally (`value` must be `like`/`dislike`; malformed JSON included) → 400 `VALIDATION_ERROR` without calling upstream, and forwards only `{ value }`. Upstream 400s still pass through.
  - The local body check runs before `forwardAuthed`, so an anonymous request with an invalid body gets 400 rather than 401.

### SI-06.5 — BFF Route Handlers: comentários (listar, publicar, respostas, excluir)
- **Status:** completed
- **Tests:** 24 passing (videos/[id]/comments 17, comments/[id]/replies 3, comments/[id] 4) + 3 new `paginationQuery` unit tests in `lib/api/__tests__/forwarding.test.ts`; tsc + lint pass
- **Observations:**
  - Added `paginationQuery(request)` to `lib/api/forwarding.ts` (shared by the comment list routes and, later, SI-06.8): `cursor` verbatim, `limit` as `Number(...)` so a non-numeric value still reaches the API and gets its 400.
  - POST checks only the shape locally (string `body`, optional string `parent_id`, valid JSON) → 400 `VALIDATION_ERROR` without calling upstream, and forwards only `{ body, parent_id? }`. Trim/length rules stay upstream (upstream 400 passed through).
  - Tests use fall-through `server.use` resolvers (`return undefined`) to capture headers/query while keeping the shared fixture responses.

### SI-06.6 — BFF Route Handler: PUT/DELETE /api/comments/[id]/reaction
- **Status:** completed
- **Tests:** 13 passing (`app/api/comments/[id]/reaction/__tests__/route.integration.test.ts`); video reaction suite (12) still green after refactor; tsc + lint pass
- **Observations:**
  - Extracted `readReactionBody` + `invalidReactionResponse` into `lib/api/reaction-body.ts`; video (SI-06.4) and comment reaction routes share it instead of duplicating the like/dislike check.
  - Placeholder 404 is exercised for real: the test deletes `OWN_ROOT_WITH_REPLY_ID` through the comment DELETE route, then reacts → `COMMENT_NOT_FOUND`.
  - 409 `VIDEO_NOT_READY` via `server.use` override (no fixture trigger). Fall-through resolvers that read the body must use `request.clone().json()`.

### SI-06.7 — BFF Route Handler: PUT/DELETE /api/channels/[nickname]/subscription
- **Status:** completed
- **Tests:** 7 passing (`app/api/channels/[nickname]/subscription/__tests__/route.integration.test.ts`); tsc + lint pass
- **Observations:**
  - No request body on either verb; plain `forwardAuthed` pass-through of `SubscriptionStateDto`.
  - Shared channel fixtures already cover 404 (`MISSING_CHANNEL_NICKNAME`) and 409 self-subscription (`FIXTURE_CHANNEL`) — no `server.use` overrides needed besides header capture.

### SI-06.8 — BFF Route Handlers: GET /api/me/subscriptions e /api/me/subscriptions/videos
- **Status:** completed
- **Tests:** 8 passing (`app/api/me/subscriptions` 4, `app/api/me/subscriptions/videos` 4); tsc + lint pass
- **Observations:**
  - Both routes reuse `paginationQuery` (SI-06.5) + `forwardAuthed`; pass-through of `SubscribedChannelPageDto` / `PublicVideoPageDto`.
  - Tests assert cursor/limit reach upstream via fall-through resolvers; 400 from the shared fixture's tampered-cursor branch.

### SI-06.9 — Retorno pós-login via `?next=` (relativo apenas)
- **Status:** completed
- **Tests:** 62 passing in lib/auth + components/auth (new: safe-next 15, login-href 2, login-form wiring +3); tsc + lint pass
- **Observations:**
  - `safeNext` also rejects any backslash and control characters (browsers strip tab/newline, so `/\t/evil.com` would become `//evil.com`), and repeated `next` params.
  - Login page became an async RSC reading `searchParams` (Next 16 Promise) and passes the validated `next` prop to `LoginForm`; the form calls `router.replace(next)` (keeps /login out of history) and then the existing `router.refresh()`.
  - Form tests added to the existing `components/auth/__tests__/login-form.wiring.test.tsx` (plan named `login-form.test.tsx`) — same artifact and setup. Invalid-next filtering lives in the page (async RSC, E2E-only) and is unit-covered by `safeNext`.
  - `lib/auth/login-href.ts` builds `/login?next=<encoded path+search>` for SI-06.13/14.

### SI-06.10 — Update Strategy for Social Mutations in the UI (Setup)
- **Status:** completed
- **Tests:** — (Setup SI); tsc + lint pass; behavior covered by SI-06.11
- **Observations:**
  - `components/social/use-optimistic-toggle.ts` carries the TD-01 snippet (useOptimistic(confirmed), setShown before await send(), setConfirmed(server) in a nested startTransition after res.ok — matches React docs for updates after await). Returns `{ shown, toggle }`.
  - Deviation: `await send().catch(() => null)` and `onError(res: Response | null)` — a network failure reverts + reports instead of throwing out of the transition to the error boundary.
  - Watch-page runtime smoke deferred to SI-06.13b (first consumer).

### SI-06.11 — Update Strategy for Social Mutations in the UI (Verification)
- **Status:** completed
- **Tests:** 4 passing (`components/social/__tests__/use-optimistic-toggle.test.tsx`, jsdom renderHook); tsc + lint pass
- **Observations:**
  - Covers: optimistic flip before the response then server body wins (server value differs from guess), revert + onError(response) on 409, revert + onError(null) on network rejection, rapid double toggle ends in the server's final state.
  - `send` is injected as a deferred Promise<Response> (caller-supplied collaborator, not a fetch mock).

### SI-06.12 — Formatadores de contagem social (`lib/format.ts`)
- **Status:** completed
- **Tests:** 30 passing in `lib/__tests__/format.test.ts` (+11 new: formatCommentCount 5, formatSubscribers 6); tsc + lint pass
- **Observations:**
  - Deviation: plan said `formatSubscribers` reuses `formatCompactCount`, but that formatter has `maximumFractionDigits: 1` (9880 → "9.9K") and the AC requires "9.88K". Added a dedicated compact formatter with `maximumSignificantDigits: 3`; `formatCompactCount`/`formatViews` unchanged.
  - `formatCommentCount` uses full `Intl.NumberFormat('en')` with singular/plural.

### SI-06.13.0 — Drift audit: Página de visualização do vídeo — interações sociais
- **Status:** completed
- **Tests:** — (audit-only)
- **Observations:**
  - Created `frontend-drift-report.md` with `## Screen: watch-social`: 4 alinhado (thumb up/down + filter icons, Avatar md 40px), 2 drift menor (Button sm radius → pill for Subscribe; ReactionButtons md padding + sm count color), 1 drift relevante (Textarea lacks the underline field drawn for the comment input → additive variant).
  - Button sm retune is safe: only other sm caller is this phase's alert-dialog.
  - Figma `figma:figma-implement-design` skill is not installed; audit ran via Figma MCP get_design_context (node 152:2219 + 156:3972) following resource:figma-design-to-code.
  - No code edits in next-frontend.

### SI-06.13a — Tela de Página de visualização do vídeo — interações sociais (visual shell)
- **Status:** completed
- **Tests:** — (shell SI); tsc + lint pass; textarea primitive test +1 (data-variant); existing social/ui/video suites green
- **Observations:**
  - Drift decisions applied: Button `sm` radius → `--radius-full`; ReactionButtons md like `pl-2.5 pr-4` / dislike `pl-1.5 pr-3` + sm count `text-muted-foreground`; Textarea rewritten on `cva` with `variant: default | underline` (+ `data-variant`).
  - `video-info.tsx` gained `channelMeta` (under the name) and `subscribe` (beside the identity) slots.
  - Shell and wiring were written together for the social controls and comments (files listed under 13b/13c) to avoid rewriting presentational components twice; the 13a AC (files exist + compile) holds.

### SI-06.13b — Tela de Página de visualização do vídeo — interações sociais (lógica & wiring)
- **Status:** completed
- **Tests:** 10 new passing (`subscribe-button.test.tsx` 5, `video-reactions.test.tsx` 5); tsc + lint pass
- **Observations:**
  - `components/social/subscribe-button.tsx`: `SubscriptionProvider` (context sharing the optimistic `SubscriptionState` from `useOptimisticToggle`) + `SubscriberCount` (`formatSubscribers`) + `SubscribeButton` (default ↔ secondary "Subscribed", `aria-pressed`; anonymous → `<Link>` to `/login?next=`).
  - `components/social/use-reaction.ts`: shared like/dislike hook (optimistic guess set/switch/clear, PUT/DELETE, UNAUTHORIZED → login, inline messages, `onGone`), used by `video-reactions.tsx` and comment items. `read-error-code.ts` reads the envelope code ("429" for the throttler body).
  - Page: `SubscriptionProvider` wraps info+description; Subscribe hidden for the owner; reactions only when `processing_status === ready`; anonymous href = `loginHref('/watch/{publicId}')`.
  - Anonymous reaction clicks use `router.push(loginHref)` (buttons keep `aria-pressed` semantics) instead of rendering links.

### SI-06.13c — Tela de Página de visualização do vídeo — seção de comentários (auto-split from SI-06.13b by /plan-build)
- **Status:** completed
- **Tests:** 16 new passing (`comment-form` 5, `comment-list` 5, `comment-item` 6); tsc + lint pass
- **Observations:**
  - `app/watch/[publicId]/data.ts` + `getFirstCommentsPage` (uncached, bearer when logged in); `components/comments/comments-section.tsx` (async RSC + `CommentsSkeleton`) rendered in a `<Suspense>` only when ready.
  - `comment-list.tsx` owns the header count (`formatCommentCount`, ±1), root form, empty state, "Show more comments" (spinner). `comment-item.tsx` owns reactions (`useReaction` sm), Reply form (roots), lazy replies (`aria-expanded`, loaded once, "Show more replies"), Delete via AlertDialog (kept open on 403 with the message; 204 → remove or "Comment deleted" placeholder keeping replies; COMMENT_NOT_FOUND → drop).
  - `comment-form.tsx`: underline Textarea, Cancel/Comment revealed on focus, counter from 1,800 chars, 429/VALIDATION/COMMENT_NOT_FOUND messages, body kept on error; anonymous → avatar + "Sign in to comment".
  - Viewer identity for Delete = `session.channelSlug` vs `comment.author.nickname`.

### SI-06.14.0 — Drift audit: Área de inscrições (feed dos canais seguidos)
- **Status:** completed
- **Tests:** none (audit-only).
- **Observations:** Figma 149:650 (VideoCard default) + 152:1588 (SideNav subscriptions list) audited via Figma MCP (figma-implement-design skill absent). 3 alinhado / 2 drift menor / 1 drift relevante (VideoCard grid variant). No code edits in this SI; the next-frontend diff is pre-existing uncommitted work from earlier SIs.

### SI-06.14a — Tela de Área de inscrições (feed dos canais seguidos) (visual shell)
- **Status:** completed
- **Tests:** `components/video/__tests__/video-card.test.tsx` +3 (list default, grid with channel, grid without channel); `lib/__tests__/initials.test.ts` (3); tsc OK; lint OK (pre-existing signup-form warning only).
- **Observations:**
  - Drift decisions applied: VideoCard `variant: list | grid` (`data-variant`), SubscribedChannels row/list/section spacing, SubscriptionFeed uses `variant="grid"`.
  - `initials()` extracted to `lib/initials.ts` (now shared by SubscribedChannels and VideoCard).
  - `components/layout/header-strip.tsx` (client: SessionContext + usePathname; hidden on auth routes, which render their own brand) mounted in `app/layout.tsx`.
  - Deviation: `PublicVideoDto` has no channel field → grid `channelName` is optional and the feed renders cards without the avatar/channel row. Follow-up: add channel summary to the feed DTO (backend).
  - Shell + wiring written together (same as SI-06.13a/b).

### SI-06.14b — Tela de Área de inscrições (feed dos canais seguidos) (lógica & wiring)
- **Status:** completed
- **Tests:** `components/subscriptions/__tests__/subscribed-channels-more.test.tsx` (4), `subscription-feed-more.test.tsx` (5), `components/layout/__tests__/header-strip.test.tsx` (5) — all pass.
- **Observations:**
  - `app/subscriptions/page.tsx`: async RSC, `redirect(loginHref('/subscriptions'))` without session or when either upstream read (`app/subscriptions/data.ts`) answers 401; feed hidden when there are no subscriptions (empty-state text from SubscribedChannels).
  - Shared `use-load-more.ts` hook + `load-more-button.tsx` (Spinner, `aria-busy`, inline "Couldn't load more"); UNAUTHORIZED → `router.push('/login?next=%2Fsubscriptions')`.
  - Page guard behavior (async RSC) is covered only by E2E per testing guide.

## Final verification (2026-12-24)

- Vitest 58 files / 337 tests, `tsc --noEmit`, `npm run lint` (pre-existing signup-form warning only), `npm run build` — all pass.
- Playwright regression suite 13/13 pass after making the Phase 05 description locator exact (`tests/video-watch.e2e-spec.ts:48` — "Show more" now also matched "Show more comments").
- Phase 06 E2E specs (`next-frontend/specs/{watch-social,watch-comments,subscriptions}.plan.md`) are not yet generated as `*.e2e-spec.ts`.
