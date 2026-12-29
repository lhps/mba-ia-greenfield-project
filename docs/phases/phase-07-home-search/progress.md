# phase-07-home-search — Progress

**Status:** completed
**SIs:** 8/8 completed

### SI-07.1 — Infra: migration de extensões e índices de catálogo e busca
- **Status:** completed
- **Tests:** 8 passing (src/database/migrations.integration-spec.ts)
- **Observations:**
  - Migration hand-written (CLI cannot express extensions, the IMMUTABLE function or GIN expression indexes) — allowed exception in typeorm-migrations rule.
  - Not yet verified that `migration:generate` proposes no index drops (SI-07.1 AC #4); check during final verification.

### SI-07.2 — Resolver categoria por slug com CATEGORY_NOT_FOUND
- **Status:** completed
- **Tests:** 5 passing (src/categories/categories.service.integration-spec.ts)
- **Observations:**
  - AC #3 (`PATCH /videos/:id` keeps `400 INVALID_CATEGORY`) relies on the existing videos-update e2e suite — code path untouched; confirmed at final verification full suite.

### SI-07.3 — Endpoint GET /videos (catálogo da home + filtro de categoria)
- **Status:** completed
- **Tests:** 23 passing (video-listing.service.integration-spec.ts, 5 new) + 5 passing (test/videos-catalog.e2e-spec.ts)
- **Observations:**
  - E2E cursor walk asserts set equality + non-increasing `published_at` instead of an exact tie order: PostgreSQL collation of `public_id` and JS `localeCompare` can disagree on mixed case.

### SI-07.4 — Cursor da busca (tier, published_at, public_id)
- **Status:** completed
- **Tests:** 9 passing (src/videos/search-cursor.util.spec.ts)
- **Observations:** none

### SI-07.5 — Infra: configuração do limite da busca
- **Status:** completed
- **Tests:** 20 passing (src/config/env.validation.spec.ts, 5 new)
- **Observations:**
  - Plan action 3 said register `searchConfig` in the root `ConfigModule.forRoot` `load`; implemented as `ConfigModule.forFeature(searchConfig)` in `VideosModule` instead, matching the existing per-domain convention (comments/views configs). The search handler (SI-07.7) calls the factory as a plain function, so DI registration is not load-bearing.

### SI-07.6 — Serviço de busca por título e canal
- **Status:** completed
- **Tests:** 33 passing (video-search.service.integration-spec.ts 7, like-pattern.util.spec.ts 2, public-video.mapper.spec.ts 1, video-listing.service.integration-spec.ts 23 regression after mapper extraction)
- **Observations:**
  - Match expression applies `immutable_unaccent(lower(...))` to both column and pattern, so accented terms ("Programação") match unaccented titles and vice versa.

### SI-07.7 — Endpoint GET /videos/search
- **Status:** completed
- **Tests:** 5 passing (test/videos-search.e2e-spec.ts) + 5 passing re-run (test/videos-catalog.e2e-spec.ts)
- **Observations:**
  - Rate-limit e2e boots its own app with `SEARCH_RATE_LIMIT=2` and restores the env vars in `afterAll` (createVideosApp writes them into process.env).

### SI-07.8 — Infra: sincronizar o contrato OpenAPI com o next-frontend
- **Status:** completed
- **Tests:** no tests (Infra) — verified: openapi.json identical in both subprojects, `/videos` (limit, category, cursor; 200/400/404) and `/videos/search` (+q; +429) present, `types.gen.ts` regenerated, next-frontend `npx tsc --noEmit` exit 0
- **Observations:**
  - Started the next-frontend compose stack (`docker compose up -d`) to run `openapi:types` in its container.

## Final verification (2026-12-28)

- `migration:run`: no pending migrations.
- Unit + integration (`npm test -- --runInBand`): 548 passing, 80 suites.
- E2E (`npm run test:e2e`): 189 passing, 29 suites (includes videos-update — `PATCH /videos/:id` still `400 INVALID_CATEGORY`, SI-07.2 AC #3).
- `npx tsc --noEmit`: first run failed with 2 TS2345 errors (union-typed query arrays in videos-catalog / videos-search e2e); fixed by typing the arrays as `Record<string, ...>[]`; re-run exit 0; both e2e files re-run green (10/10).
- `npm run lint`: exit 0 (auto-fix reformatted search-cursor.util.spec.ts and videos-search.e2e-spec.ts).
- Schema drift (`migration:generate`): "No changes in database schema were found" — SI-07.1 AC #4 confirmed.
- next-frontend `npx tsc --noEmit`: exit 0 (SI-07.8).

