---
kind: phase
name: phase-07-home-search
test_specs_aware: true
sources_mtime:
  docs/phases/phase-07-home-search/context.md: "2026-12-28T19:34:30-03:00"
  docs/decisions/technical-decisions-phase-07-home-search.md: "2026-12-28T19:33:53-03:00"
  docs/decisions/technical-decisions-openapi-docs-nestjs.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-next-frontend-openapi-typing.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-next-frontend-msw-foundation.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-next-frontend-config-base.md: "2026-10-21T16:43:34-03:00"
---

# Phase 07 — Página Inicial, Busca e Finalização (backend slice: home-search)

## Objective

Deliver the backend and cross-layer contracts for the "Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)", the "Filtro de vídeos por categoria na home", the "Barra de busca (pesquisa por título e canal)" and the "Paginação ou scroll infinito nas listagens de vídeos" — a public keyset-paginated catalog with category filter and a throttled, accent-insensitive search by title and channel — which the Phase 07 frontend slice consumes.

---

## Step Implementations

### SI-07.1 — Infra: migration de extensões e índices de catálogo e busca

**Description:** Cria no PostgreSQL os objetos que o catálogo e a busca exigem — extensões `pg_trgm`/`unaccent`, a função `immutable_unaccent` e os índices btree/GIN — antes de qualquer query nova.

**Technical actions:**

1. Criar `src/database/migrations/<timestamp>-AddCatalogSearchIndexes.ts` — `up`: `CREATE EXTENSION IF NOT EXISTS pg_trgm`, `CREATE EXTENSION IF NOT EXISTS unaccent`, função `immutable_unaccent(text)` (`LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT`, corpo `SELECT public.unaccent('public.unaccent'::regdictionary, $1)`), btree `IDX_videos_published_at_public_id` e `IDX_videos_category_published_at_public_id`, GIN `IDX_videos_title_trgm`, `IDX_channels_name_trgm`, `IDX_channels_nickname_trgm`; `down`: remove índices e função, mantém extensões (per `### Data Model`; `phase-07-home-search/TD-01`, `phase-07-home-search/TD-02`, `phase-07-home-search/TD-03`)
2. Declarar os índices nas entidades — `Video`: `@Index('IDX_videos_published_at_public_id', ['published_at', 'public_id'])`, `@Index('IDX_videos_category_published_at_public_id', ['category_id', 'published_at', 'public_id'])`, `@Index('IDX_videos_title_trgm', { synchronize: false })`; `Channel`: `@Index('IDX_channels_name_trgm', { synchronize: false })`, `@Index('IDX_channels_nickname_trgm', { synchronize: false })` — os GIN de expressão ficam fora do diff de schema
3. Registrar a nova migration em `src/database/migrations.integration-spec.ts` (lista de migrations e contagem de migrations aplicadas)
4. Criar `src/test/ensure-search-sql.ts` — `ensureSearchSqlObjects(dataSource)`: `CREATE EXTENSION IF NOT EXISTS` das duas extensões + `CREATE OR REPLACE FUNCTION immutable_unaccent(...)` idêntica à migration, para suítes cujo schema vem de `synchronize: true` (que não cria funções)

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| Migration `AddCatalogSearchIndexes` | Integration: aplica e reverte; índices presentes em `pg_indexes`; `immutable_unaccent` remove acentos | `src/database/migrations.integration-spec.ts` |

**Dependencies:** none

**Acceptance criteria:**

- Após rodar as migrations, `pg_indexes` lista `IDX_videos_published_at_public_id`, `IDX_videos_category_published_at_public_id`, `IDX_videos_title_trgm`, `IDX_channels_name_trgm` e `IDX_channels_nickname_trgm`
- `SELECT immutable_unaccent('Programação')` retorna `Programacao`
- Reverter a migration remove os cinco índices e a função `immutable_unaccent`, sem afetar as tabelas `videos` e `channels`
- Gerar uma nova migration a partir das entidades não propõe remover os índices GIN

---

### SI-07.2 — Resolver categoria por slug com CATEGORY_NOT_FOUND

**Description:** Dá ao módulo de categorias a busca por slug que falha com `CATEGORY_NOT_FOUND`, usada pelas duas rotas para recusar um filtro desconhecido em vez de devolver uma página vazia.

**Technical actions:**

1. Adicionar `CategoryNotFoundException` em `src/common/exceptions/domain.exception.ts` — `super('CATEGORY_NOT_FOUND', 404, 'Category not found')` (per `### Error Catalog`; `phase-07-home-search/TD-02`)
2. Adicionar `CategoriesService.findBySlugOrFail(slug)` em `src/categories/categories.service.ts` — devolve a `Category` ou lança `CategoryNotFoundException`; `CategoriesService` já é exportado por `CategoriesModule` e importado por `VideosModule`

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `CategoriesService.findBySlugOrFail` | Integration: DB contract — slug existente e slug desconhecido | `src/categories/categories.service.integration-spec.ts` |

**Dependencies:** none

**Acceptance criteria:**

- `findBySlugOrFail('musica')` devolve a categoria semeada "Música"
- `findBySlugOrFail('nao-existe')` lança erro com `errorCode` `CATEGORY_NOT_FOUND` e HTTP `404`
- `PATCH /videos/:id` com categoria inexistente continua retornando `400` `INVALID_CATEGORY`

---

### SI-07.3 — Endpoint GET /videos (catálogo da home + filtro de categoria)

**Route:** GET /videos
**Test Specs:** see `nestjs-project/specs/videos-catalog.plan.md`
**Authorization:** Anonymous, Authenticated e Owner — mesmo resultado para todos (per `### Authorization Matrix`)

**Description:** Entrega o grid da home: todos os vídeos publicados, públicos e prontos, mais novos primeiro, com filtro opcional por slug de categoria e o cursor keyset herdado.

**Technical actions:**

1. Criar `src/videos/dto/catalog-videos-query.dto.ts` — `CatalogVideosQueryDto` com `category` (opcional, string não vazia), `cursor` (opcional, string) e `limit` (inteiro 1–50, default 24 via `PUBLIC_LISTING_PAGINATION`) (per `### API Contracts` → `GET /videos`)
2. Adicionar `VideoListingService.listPublicCatalog(categorySlug, cursor, limit)` em `src/videos/video-listing.service.ts` — decodifica o cursor com `decodeCursor`, resolve a categoria com `CategoriesService.findBySlugOrFail` quando `categorySlug` vem preenchido, e chama `listPublicPage` com escopo "todos os canais" ou `video.category_id = :categoryId`, sem mudar ordem nem cursor (per `phase-07-home-search/TD-01`, `phase-07-home-search/TD-02`, `phase-04-channel-management/TD-09`)
3. Criar `src/videos/video-catalog.controller.ts` — `@Controller('videos')` com handler `@Public()` `@SkipThrottle()` `@Get()` que devolve `PublicVideoPageDto`; decoradores `@ApiOperation` e `@ApiResponse` para 200, 400 `VALIDATION_ERROR` e 404 `CATEGORY_NOT_FOUND` com o `errorSchema` usado pelos outros controllers (per `phase-07-home-search/TD-07`, `openapi-docs-nestjs/TD-01`)
4. Registrar `VideoCatalogController` em `src/videos/videos.module.ts` **antes** de `VideosController` no array `controllers`, com comentário explicando que `GET /videos/search` (SI-07.7) precisa ser registrado antes de `GET /videos/:id` (per `phase-07-home-search/TD-02`)

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `VideoListingService.listPublicCatalog` | Integration: DB contract — vídeos de vários canais, filtro por categoria, slug desconhecido, drafts/unlisted/não prontos excluídos, continuação pelo cursor | `src/videos/video-listing.service.integration-spec.ts` |

**Dependencies:** SI-07.1 (índice `(published_at, public_id)` e `(category_id, published_at, public_id)`), SI-07.2 (`findBySlugOrFail`)

**Acceptance criteria:**

- `GET /videos` sem token retorna `200` com `items` de vários canais ordenados por `published_at` desc e `next_cursor` não nulo quando existem mais de 24 vídeos elegíveis
- `GET /videos?cursor=<next_cursor>` retorna a página seguinte sem repetir nem pular vídeos; a última página traz `next_cursor: null`
- `GET /videos?category=musica` retorna apenas vídeos da categoria Música
- `GET /videos?category=nao-existe` retorna `404` com `error: "CATEGORY_NOT_FOUND"`
- `GET /videos?cursor=abc` ou `GET /videos?limit=51` retorna `400` com `error: "VALIDATION_ERROR"`
- Vídeos em draft, unlisted ou com `processing_status` diferente de `ready` nunca aparecem, nem para o dono autenticado
- Muitas requisições seguidas a `GET /videos` do mesmo IP nunca retornam `429`

---

### SI-07.4 — Cursor da busca (tier, published_at, public_id)

**Description:** Codec do cursor opaco da busca, que estende o cursor herdado com o inteiro `tier`; fica separado do cursor do catálogo para que um não seja aceito no lugar do outro.

**Technical actions:**

1. Criar `src/videos/search-cursor.util.ts` — `SearchCursor { tier: 0 | 1; published_at: string; public_id: string }`, `encodeSearchCursor` (base64url de `tier|published_at|public_id`) e `decodeSearchCursor`, que reaproveita `isValidUtcInstant` e `isPublicId` e lança `InvalidPaginationCursorException` para entrada que não seja base64url, número de partes diferente de 3, `tier` fora de {`0`, `1`}, instante inválido ou `public_id` inválido (per `### API Contracts` → Validation Rules; `phase-07-home-search/TD-05`)

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `search-cursor.util` | Unit: ida e volta, cursor do catálogo recusado, tier inválido, instante e public_id inválidos, caracteres fora de base64url | `src/videos/search-cursor.util.spec.ts` |

**Dependencies:** none

**Acceptance criteria:**

- Um cursor gerado por `encodeSearchCursor` volta idêntico de `decodeSearchCursor`, incluindo `published_at` com microssegundos
- Um cursor de catálogo (`published_at|public_id`) é recusado com `VALIDATION_ERROR` "Pagination cursor is invalid"
- `tier` igual a `2`, `-1` ou não numérico é recusado com `VALIDATION_ERROR`

---

### SI-07.5 — Infra: configuração do limite da busca

**Description:** Torna o limite por IP da busca configurável por env, no mesmo padrão dos limites de comentário da fase 06.

**Technical actions:**

1. Criar `src/config/search.config.ts` — `registerAs('search', () => ({ rateLimit, rateTtlSeconds }))` lendo `SEARCH_RATE_LIMIT` (default 30) e `SEARCH_RATE_TTL_SECONDS` (default 60) (per `phase-01-configuracao-base/TD-03`, `phase-07-home-search/TD-07`)
2. Adicionar `SEARCH_RATE_LIMIT: Joi.number().integer().min(1).default(30)` e `SEARCH_RATE_TTL_SECONDS: Joi.number().integer().min(1).default(60)` em `src/config/env.validation.ts` (per `phase-01-configuracao-base/TD-02`)
3. Registrar `searchConfig` no `load` do `ConfigModule.forRoot` em `src/app.module.ts`
4. Documentar as duas variáveis em `nestjs-project/.env.example`

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| Schema Joi (`SEARCH_RATE_LIMIT`, `SEARCH_RATE_TTL_SECONDS`) | Unit: defaults aplicados e valores menores que 1 ou não inteiros recusados | `src/config/env.validation.spec.ts` |

**Dependencies:** none

**Acceptance criteria:**

- A aplicação sobe sem `SEARCH_RATE_LIMIT`/`SEARCH_RATE_TTL_SECONDS` no ambiente e usa 30 requisições por 60 segundos
- `SEARCH_RATE_LIMIT=0` ou `SEARCH_RATE_TTL_SECONDS=abc` faz a validação de env falhar no boot
- `.env.example` lista as duas variáveis com seus defaults

---

### SI-07.6 — Serviço de busca por título e canal

**Description:** Implementa a consulta da busca — match por trigramas sem acento, tiers título/canal e keyset exato — num serviço próprio, separado das listagens por recência.

**Technical actions:**

1. Extrair `toPublicVideo` de `VideoListingService` para `src/videos/public-video.mapper.ts` — `PublicVideoMapper` injetável que usa `ThumbnailUrlResolver`; `VideoListingService` passa a delegar ao mapper, sem mudar o card devolvido (per `phase-07-home-search/TD-04`)
2. Criar `src/videos/like-pattern.util.ts` — `escapeLikePattern(term)` escapa `\`, `%` e `_` para que o termo do usuário seja comparado literalmente (per `### Data Model` → Search matching and ordering)
3. Criar `src/videos/video-search.service.ts` — `VideoSearchService.search(term, categorySlug, cursor, limit)`: decodifica `cursor` com `decodeSearchCursor`; resolve `categorySlug` via `CategoriesService.findBySlugOrFail`; aplica os filtros de elegibilidade das listagens públicas; match `immutable_unaccent(lower(video.title))`, `immutable_unaccent(lower(channel.name))` ou `immutable_unaccent(lower(channel.nickname))` `ILIKE '%' || immutable_unaccent(lower(:term)) || '%'` com o termo escapado; `tier` = `0` se o título casou, senão `1`; ordem `tier ASC, published_at DESC, public_id DESC`; keyset `tier > t OR (tier = t AND (published_at, public_id) < (p, id))`; busca `limit + 1` linhas e codifica `next_cursor` com `encodeSearchCursor` usando o `published_at` em microssegundos (`to_char(... 'US')`, como em `listPublicPage`) (per `phase-07-home-search/TD-03`, `phase-07-home-search/TD-04`, `phase-07-home-search/TD-05`)
4. Registrar `PublicVideoMapper` e `VideoSearchService` como providers em `src/videos/videos.module.ts`

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `VideoSearchService` | Integration: DB contract — match sem acento/caixa no título, por nome e por nickname do canal, título antes de canal, recência dentro do tier, cursor atravessando os tiers, `%`/`_` literais, filtro e slug desconhecido, inelegíveis excluídos (chama `ensureSearchSqlObjects` no `beforeAll`) | `src/videos/video-search.service.integration-spec.ts` |
| `escapeLikePattern` | Unit: escapa `\`, `%`, `_` e mantém o resto | `src/videos/like-pattern.util.spec.ts` |
| `PublicVideoMapper` | Unit: monta o card com `ThumbnailUrlResolver` mockado (`published_at` ISO, `channel` com `nickname`/`name`) | `src/videos/public-video.mapper.spec.ts` |

**Dependencies:** SI-07.1 (função `immutable_unaccent`, índices GIN e helper de teste), SI-07.2 (`findBySlugOrFail`), SI-07.4 (cursor da busca)

**Acceptance criteria:**

- Buscar `programacao` encontra o vídeo de título "Aulas de Programação"; buscar `PROG` também
- Buscar o nome ou o nickname de um canal devolve os vídeos públicos desse canal, mesmo que nenhum título contenha o termo
- Um vídeo cujo título casa aparece antes de qualquer vídeo que só casou pelo canal, mesmo que este seja mais recente
- Percorrer todas as páginas pelo `next_cursor` devolve cada vídeo que casa exatamente uma vez, incluindo a passagem do tier `0` para o tier `1`
- Buscar `100%` não trata `%` como curinga: só casam títulos ou canais que contêm literalmente `100%`
- Vídeos em draft, unlisted ou não prontos nunca aparecem nos resultados
- As listagens existentes (canal, feed de inscrições, sugestões) devolvem os mesmos cards de antes da extração do mapper

---

### SI-07.7 — Endpoint GET /videos/search

**Route:** GET /videos/search
**Test Specs:** see `nestjs-project/specs/videos-search.plan.md`
**Authorization:** Anonymous, Authenticated e Owner — mesmo resultado para todos, com limite por IP (per `### Authorization Matrix`)

**Description:** Expõe a busca da barra de pesquisa: `q` obrigatório e limitado, filtro opcional de categoria, cursor próprio e um limite por IP que não afeta o catálogo nem as rotas de auth.

**Technical actions:**

1. Criar `src/videos/dto/search-videos-query.dto.ts` — `SearchVideosQueryDto` com `q` (`@Transform` que faz trim, `@IsString`, 2–100 caracteres), `category` (opcional, string não vazia), `cursor` (opcional, string) e `limit` (inteiro 1–50, default 24) (per `### API Contracts` → `GET /videos/search` e Validation Rules; `phase-07-home-search/TD-07`)
2. Adicionar a `VideoCatalogController` o handler `@Public()` `@Get('search')` que chama `VideoSearchService.search`, com `@Throttle({ default: { limit: () => searchConfig().rateLimit, ttl: () => searchConfig().rateTtlSeconds * 1000 } })` — a factory `registerAs` é chamada como função comum, e o contador do throttler é por rota (per `phase-07-home-search/TD-07`, `phase-01-configuracao-base/TD-04`, `phase-02-auth/TD-08`)
3. Documentar o handler com `@ApiOperation` e `@ApiResponse` para 200 `PublicVideoPageDto`, 400 `VALIDATION_ERROR`, 404 `CATEGORY_NOT_FOUND` e 429 (per `openapi-docs-nestjs/TD-01`)

**Tests:** _(empty — controller e DTO cobertos pelo E2E da spec de /plan-test-specs; serviço testado em SI-07.6)_

**Dependencies:** SI-07.3 (`VideoCatalogController` registrado antes de `VideosController`), SI-07.5 (`searchConfig`), SI-07.6 (`VideoSearchService`)

**Acceptance criteria:**

- `GET /videos/search?q=programacao` sem token retorna `200` com `PublicVideoPageDto` em que os vídeos com o termo no título vêm primeiro
- `GET /videos/search` responde pela busca, nunca por `GET /videos/:id` com `public_id` `search`
- `GET /videos/search?q=a`, `q` com 101 caracteres, `q` só com espaços ou sem `q` retorna `400` com `error: "VALIDATION_ERROR"`
- `GET /videos/search?q=ab&category=nao-existe` retorna `404` com `error: "CATEGORY_NOT_FOUND"`
- `GET /videos/search?q=ab&cursor=<next_cursor de GET /videos>` retorna `400` com `error: "VALIDATION_ERROR"`
- Com `SEARCH_RATE_LIMIT=2`, a terceira busca do mesmo IP dentro da janela retorna `429`, enquanto `GET /videos` e `POST /auth/login` desse IP seguem sem `429` por causa dela

---

### SI-07.8 — Infra: sincronizar o contrato OpenAPI com o next-frontend

**Description:** Publica os dois contratos novos no `openapi.json` e nos tipos gerados do frontend, para que o slice frontend da fase 07 os consuma sem redigitar shapes e o check de frescor do CI continue verde.

**Technical actions:**

1. Regenerar `nestjs-project/openapi.json` com `docker compose exec nestjs-api npm run openapi:export` (per `openapi-docs-nestjs/TD-02`)
2. Copiar para `next-frontend/openapi.json` com `scripts/sync-openapi.sh`, rodado no host a partir da raiz do repositório (per `next-frontend-openapi-typing/TD-02`)
3. Regenerar `next-frontend/lib/api/types.gen.ts` com `docker compose exec next-frontend npm run openapi:types` e commitar `openapi.json` + `types.gen.ts` juntos (per `next-frontend-openapi-typing/TD-03`)

**Tests:** _(empty — Infra)_

**Dependencies:** SI-07.3 (`GET /videos` documentado), SI-07.7 (`GET /videos/search` documentado)

**Acceptance criteria:**

- `nestjs-project/openapi.json` e `next-frontend/openapi.json` são idênticos e contêm as operações `GET /videos` e `GET /videos/search` com os parâmetros `category`, `cursor`, `limit` (e `q` na busca) e as respostas 200/400/404 (e 429 na busca)
- `next-frontend/lib/api/types.gen.ts` expõe `paths["/videos"]["get"]` e `paths["/videos/search"]["get"]`
- `npx tsc --noEmit` no `next-frontend` continua passando após a regeneração

---

## Technical Specifications

### Data Model

No new tables or columns. This slice adds database objects for the catalog listing (phase-07-home-search/TD-01, TD-02) and the search matching engine (phase-07-home-search/TD-03), all in one migration.

#### Extensions and function (migration only)

| Object | Definition | Notes |
|--------|------------|-------|
| extension `pg_trgm` | `CREATE EXTENSION IF NOT EXISTS pg_trgm` | Ships in the official `postgres:17` image; provides `gin_trgm_ops`, which supports `LIKE`/`ILIKE` index searches |
| extension `unaccent` | `CREATE EXTENSION IF NOT EXISTS unaccent` | Ships in the official `postgres:17` image |
| function `immutable_unaccent(text) RETURNS text` | `LANGUAGE sql IMMUTABLE PARALLEL SAFE STRICT`, body `SELECT public.unaccent('public.unaccent'::regdictionary, $1)` | `unaccent` is not immutable, so an `IMMUTABLE` SQL wrapper is required for the index expression (phase-07-home-search/TD-03). Dictionary and function are schema-qualified so the result does not depend on `search_path` |

`down` drops the indexes below, then the function, and leaves both extensions installed (other objects may depend on them).

#### Video (indexes added)

| Index | Columns / expression | Serves |
|-------|----------------------|--------|
| `IDX_videos_published_at_public_id` | btree `(published_at, public_id)` | Home catalog without category: newest first, `public_id` tie-breaker, keyset (phase-07-home-search/TD-01) |
| `IDX_videos_category_published_at_public_id` | btree `(category_id, published_at, public_id)` | Catalog with `category` filter, same order and cursor (phase-07-home-search/TD-02) |
| `IDX_videos_title_trgm` | GIN `(immutable_unaccent(lower(title)) gin_trgm_ops)` | Search title match (phase-07-home-search/TD-03) |

The two btree indexes are declared on the `Video` entity with `@Index([...])`. The GIN expression index cannot be expressed through TypeORM column metadata: it is created in the migration and declared on the entity as `@Index('IDX_videos_title_trgm', { synchronize: false })` so schema diffing never drops it.

#### Channel (indexes added)

| Index | Columns / expression | Serves |
|-------|----------------------|--------|
| `IDX_channels_name_trgm` | GIN `(immutable_unaccent(lower(name)) gin_trgm_ops)` | Search channel match by name (phase-07-home-search/TD-03, TD-04) |
| `IDX_channels_nickname_trgm` | GIN `(immutable_unaccent(lower(nickname)) gin_trgm_ops)` | Search channel match by nickname (phase-07-home-search/TD-03, TD-04) |

Both declared on the `Channel` entity as `@Index('<name>', { synchronize: false })`, created in the migration.

**Relations:** unchanged — `Video` many-to-one `Channel` (`channel_id`), `Video` many-to-one `Category` (`category_id`, nullable; a published video always has one per phase-04-channel-management/TD-02).

#### Search matching and ordering (query contract)

- **Eligibility:** the same filters as every public listing — `publication_status = 'published'`, `visibility = 'public'`, `processing_status = 'ready'`, `published_at IS NOT NULL` (phase-04-channel-management/TD-04 revision). Optional `category` narrows by `category_id`.
- **Match:** a video matches when `immutable_unaccent(lower(video.title))` contains the term, OR when `immutable_unaccent(lower(channel.name))` or `immutable_unaccent(lower(channel.nickname))` contains it (phase-07-home-search/TD-03, TD-04). Comparison is `ILIKE '%' || immutable_unaccent(lower(:term)) || '%'`, with `%`, `_` and `\` in the user term escaped so they match literally.
- **Tier:** `tier` = `0` when the title matched, `1` when only the channel (name or nickname) matched (phase-07-home-search/TD-05).
- **Order:** `tier ASC, published_at DESC, public_id DESC`.
- **Keyset:** after cursor `(t, p, id)` → `tier > t OR (tier = t AND (published_at, public_id) < (p, id))`; one extra row is fetched to decide `next_cursor`.

### API Contracts

Both routes are `@Public()` reads in the `videos` resource and return the inherited `PublicVideoPageDto` card page (phase-06-social-interactions/TD-09, phase-07-home-search/TD-04). Wire fields are snake_case (phase-03-videos/TD-09 revision). `GET /videos/search` must be registered before `GET /videos/:id` so `search` is never read as a video id (phase-07-home-search/TD-02). The page size stays at the inherited default (24) so the frontend's infinite-scroll sentinel needs nothing new (phase-07-home-search/TD-06).

#### GET /videos (SI-07.3)

Home catalog and category filter: every published, public and ready video, newest `published_at` first, `public_id` as tie-breaker, keyset cursor reused as-is from phase-04-channel-management/TD-09 (phase-07-home-search/TD-01, TD-02). Not throttled — `@SkipThrottle()` (phase-07-home-search/TD-07).

**Request query parameters:**
- category: string, optional — category `slug` (e.g. `musica`); when present, must be a non-empty string; only videos of that category are listed
- cursor: string, optional — opaque value from a previous `next_cursor`; omit for the first page
- limit: integer, optional — 1–50, default 24

**Response 200:** `PublicVideoPageDto`
- items: `PublicVideoDto[]` — each with public_id: string, title: string, thumbnail_url: string | null, duration_seconds: number | null, published_at: string (date-time), view_count: integer, channel: { nickname: string, name: string }
- next_cursor: string | null — opaque base64url of `published_at|public_id`; null on the last page

**Error responses:**
- 404 CATEGORY_NOT_FOUND: when `category` is not the slug of an existing category
- 400 VALIDATION_ERROR: when `cursor` is malformed or tampered, `limit` is outside 1–50 or not an integer, or `category` is empty

---

#### GET /videos/search (SI-07.6)

Search by title and channel: videos whose title, channel name or channel nickname contains the term, accent- and case-insensitive (phase-07-home-search/TD-03, TD-04); title matches first, then channel-only matches, newest first inside each tier (phase-07-home-search/TD-05). Throttled per client IP by its own limit (phase-07-home-search/TD-07).

**Request query parameters:**
- q: string, required — trimmed; 2–100 characters after trimming
- category: string, optional — category `slug`; when present, must be a non-empty string; narrows results to that category
- cursor: string, optional — opaque value from a previous search `next_cursor`; omit for the first page. Catalog cursors are not accepted here
- limit: integer, optional — 1–50, default 24

**Response 200:** `PublicVideoPageDto` (same shape as `GET /videos`)
- items: `PublicVideoDto[]`
- next_cursor: string | null — opaque base64url of `tier|published_at|public_id` (`tier` is `0` or `1`); null on the last page

**Error responses:**
- 404 CATEGORY_NOT_FOUND: when `category` is not the slug of an existing category
- 400 VALIDATION_ERROR: when `q` is missing or outside 2–100 characters after trimming, `cursor` is malformed, tampered or not a search cursor, `limit` is outside 1–50, or `category` is empty
- 429 (ThrottlerException, Nest default body): when the client IP exceeds `SEARCH_RATE_LIMIT` requests per `SEARCH_RATE_TTL_SECONDS`

---

#### Validation Rules — catalog and search queries

- `q` (search only): required; whitespace trimmed before validation; min 2, max 100 characters; out-of-range terms are rejected before any query runs (phase-07-home-search/TD-07).
- `category`: optional; non-empty string; resolved by slug — an unknown slug is 404 `CATEGORY_NOT_FOUND`, never an empty page, on both routes (phase-07-home-search/TD-02).
- `cursor`: optional; base64url only; catalog decodes `published_at|public_id` (existing `decodeCursor`), search decodes `tier|published_at|public_id` with `tier` ∈ {`0`, `1`}, `published_at` a valid UTC instant and `public_id` a valid 11-char id; anything else → 400 `VALIDATION_ERROR` "Pagination cursor is invalid".
- `limit`: optional integer 1–50, default 24 (`PUBLIC_LISTING_PAGINATION`).
- Search rate limit: `SEARCH_RATE_LIMIT` (integer ≥ 1, default 30) requests per `SEARCH_RATE_TTL_SECONDS` (integer ≥ 1, default 60) per client IP (`req.ip`, one trusted proxy hop per phase-05-video-watch/TD-01 revision), validated in the Joi env schema and exposed through a `registerAs('search', …)` config factory (phase-01-configuracao-base/TD-02, TD-03). Applied with `@Throttle({ default: { limit, ttl } })` on the search handler only, resolving the values from the config factory; the counter is per route, so it never consumes the auth endpoints' quota.

### Authorization Matrix

Both routes are public reads. A bearer token, if sent, is ignored: results are identical for every caller and never include drafts or unlisted videos, not even the caller's own (phase-04-channel-management/TD-04 revision).

| Endpoint | Anonymous | Authenticated | Owner |
|----------|-----------|---------------|-------|
| GET /videos | ✓ | ✓ | ✓ (own drafts/unlisted excluded) |
| GET /videos/search | ✓ (per-IP search limit) | ✓ (per-IP search limit) | ✓ (own drafts/unlisted excluded) |

### Error Catalog

Error envelope inherited from phase-02-auth/TD-07: `{ statusCode, error, message }`, `error` carrying the domain code.

| errorCode | HTTP | Trigger |
|-----------|------|---------|
| CATEGORY_NOT_FOUND | 404 | `GET /videos` or `GET /videos/search` with a `category` slug that matches no category (new in this slice — phase-07-home-search/TD-02) |
| VALIDATION_ERROR | 400 | Malformed/tampered `cursor` (or a catalog cursor sent to search), `limit` outside 1–50, empty `category`, or `q` missing / outside 2–100 characters after trimming (inherited code) |
| _(ThrottlerException)_ | 429 | `GET /videos/search` beyond `SEARCH_RATE_LIMIT` per `SEARCH_RATE_TTL_SECONDS` from the same client IP — Nest default throttler body, same as the existing auth limit (phase-07-home-search/TD-07) |

`INVALID_CATEGORY` (400, used by `PATCH /videos/:id`) is not reused: on these read routes an unknown slug is a missing resource, not an invalid body.

---

## Dependency Map

```
SI-07.1 (root)
├── SI-07.3 — depends on SI-07.1 + SI-07.2 (catalog indexes and category lookup before the catalog route)
│   └── SI-07.7 — depends on SI-07.3 + SI-07.5 + SI-07.6 (controller registered before VideosController; search config; search service)
│       └── SI-07.8 — depends on SI-07.3 + SI-07.7 (both routes documented before the contract sync)
└── SI-07.6 — depends on SI-07.1 + SI-07.2 + SI-07.4 (immutable_unaccent + GIN indexes, category lookup, search cursor)
    └── SI-07.7 — (see above)
SI-07.2 (root, independent)
├── SI-07.3 — (see above)
└── SI-07.6 — (see above)
SI-07.4 (root, independent)
└── SI-07.6 — (see above)
SI-07.5 (root, independent)
└── SI-07.7 — (see above)
```

---

## Deliverables

- [ ] SI-07.1 — Infra: migration de extensões e índices de catálogo e busca
- [ ] SI-07.2 — Resolver categoria por slug com CATEGORY_NOT_FOUND
- [ ] SI-07.3 — Endpoint GET /videos (catálogo da home + filtro de categoria)
- [ ] SI-07.4 — Cursor da busca (tier, published_at, public_id)
- [ ] SI-07.5 — Infra: configuração do limite da busca
- [ ] SI-07.6 — Serviço de busca por título e canal
- [ ] SI-07.7 — Endpoint GET /videos/search
- [ ] SI-07.8 — Infra: sincronizar o contrato OpenAPI com o next-frontend

**Full test suites:**

- [ ] Migrations applied to the dev/test database (`docker compose exec nestjs-api npm run migration:run`) — the e2e app runs with `synchronize: false`
- [ ] Backend tests pass (`cd nestjs-project && docker compose exec nestjs-api npm test -- --runInBand`)
- [ ] E2E tests pass (`cd nestjs-project && docker compose exec nestjs-api npm run test:e2e`)
- [ ] Type/compilation checks pass (`cd nestjs-project && docker compose exec nestjs-api npx tsc --noEmit`)
- [ ] Lint passes (`cd nestjs-project && docker compose exec nestjs-api npm run lint`)
- [ ] Frontend type check still passes after the contract sync (`cd next-frontend && docker compose exec next-frontend npx tsc --noEmit`)
