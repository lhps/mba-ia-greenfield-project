---
kind: phase
name: phase-06-social-interactions-frontend
test_specs_aware: true
sources_mtime:
  docs/phases/phase-06-social-interactions-frontend/context.md: "2026-12-04T00:05:16-03:00"
  docs/decisions/technical-decisions-phase-06-social-interactions-frontend.md: "2026-12-04T00:04:18-03:00"
  docs/decisions/technical-decisions-next-frontend-msw-foundation.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-next-frontend-openapi-typing.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-next-frontend-config-base.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-openapi-docs-nestjs.md: "2026-10-21T16:43:34-03:00"
---

# Phase 06 — Interações Sociais (Likes, Comentários, Inscrições) — frontend slice

## Objective

Deliver the "Interface completa de comentários, likes e inscrições" in `next-frontend`: like/dislike on videos and comments, the comment thread on `/watch/[publicId]` (post, reply, delete, show more, lazy replies), the Subscribe button with subscriber count, and the subscribed-channels area at `/subscriptions`, all through the BFF over the endpoints delivered by the sibling slice `phase-06-social-interactions`.

---

## Step Implementations

### SI-06.0.1 — Infra: install batch shadcn primitives

**Description:** Instalar via CLI os primitives shadcn exigidos pelas telas — `textarea` (campo de comentário, inventário 158:3860) e `alert-dialog` (confirmação de exclusão de comentário, per `phase-06-social-interactions-frontend/TD-02` revision).

**Technical actions:**

1. Rodar `npx shadcn@latest add alert-dialog textarea` dentro do container — gera `components/ui/alert-dialog.tsx` e `components/ui/textarea.tsx`; corrigir o import `cn` gerado para `@/lib/utils` e trocar ícones externos por componentes de `@/components/icons/` (regra next-frontend-ui).
2. Reconciliar as classes base com os tokens do projeto (`border-input`, `text-body-lg`, `rounded-[var(--radius-*)]`) e commitar os arquivos gerados.

**Tests:** _(empty — Infra)_

**Dependencies:** none

**Acceptance criteria:**

- `components/ui/alert-dialog.tsx` e `components/ui/textarea.tsx` existem e seguem o padrão de `components/ui/button.tsx` (`data-slot`, sem `forwardRef`).
- `package.json` não ganha biblioteca de ícones externa.
- `npx tsc --noEmit` e `npm run lint` passam com os arquivos gerados.

---

### SI-06.0.2 — Tests shadcn batch (alert-dialog, textarea)

**Description:** Unit tests para os primitives instalados em SI-06.0.1 — variants, a11y, data-slot, event handlers.

**Technical actions:**

1. Criar `components/ui/__tests__/alert-dialog.test.tsx` e `components/ui/__tests__/textarea.test.tsx` (docblock `// @vitest-environment jsdom`).

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `alert-dialog.tsx` | Unit per testing-guide-next-frontend § "UI Primitives" — abre/fecha, foco preso no diálogo e devolvido ao gatilho, ação de confirmação dispara handler, data-slot | `components/ui/__tests__/alert-dialog.test.tsx` |
| `textarea.tsx` | Unit per testing-guide-next-frontend § "UI Primitives" — `aria-invalid`, `disabled`, data-slot, onChange | `components/ui/__tests__/textarea.test.tsx` |

**Dependencies:** SI-06.0.1

**Acceptance criteria:**

- Cada primitive do lote tem arquivo de teste cobrindo data-slot, atributos ARIA e handlers.
- Os testes passam com `npm test` no container.

---

### SI-06.0.3 — Custom-ui: spinner.tsx

**Description:** Criar `components/ui/spinner.tsx` — indicador de carregamento circular (ProgressCircular 149:1185) usado como estado pendente dos botões "Show more"; `spinner` não está no registry shadcn listado.

**Technical actions:**

1. Criar `components/ui/spinner.tsx` per UI Contract (`#### Screen: Área de inscrições` → Reused DS components): `cva` com tamanhos, `role="status"`, `aria-label` padrão "Loading", cor via `currentColor`/tokens, animação via utilitário Tailwind.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `spinner.tsx` | Unit per testing-guide-next-frontend § "UI Primitives" + custom-logic — `role="status"`, nome acessível, data-slot/data-size por variante | `components/ui/__tests__/spinner.test.tsx` |

**Dependencies:** none

**Acceptance criteria:**

- `components/ui/spinner.tsx` existe com `data-slot="spinner"` e expõe nome acessível "Loading" por padrão.
- O spinner usa apenas tokens do projeto (sem cores ou tamanhos hardcoded).

---

### SI-06.0.4 — Custom-business simple group: filter-list-icon + thumb-down-icon + thumb-up-icon

**Description:** Criar os ícones SVG do Figma usados pelas reações e pelo rótulo de ordenação, seguindo a regra de ícones (sem biblioteca externa).

**Technical actions:**

1. Criar `components/icons/filter-list-icon.tsx` a partir do asset Figma (158:3848).
2. Criar `components/icons/thumb-down-icon.tsx` a partir do componente Figma 165:2350.
3. Criar `components/icons/thumb-up-icon.tsx` a partir do componente Figma 165:2362 — cada ícone tipado como `React.ComponentProps<"svg">`, `currentColor`, `viewBox` do SVG, sem `width`/`height`, `aria-hidden="true"`.

**Tests:** _(empty — icons are not unit-tested per testing-guide-next-frontend § "Icons → None")_

**Dependencies:** none

**Acceptance criteria:**

- Os três arquivos existem em `components/icons/` exportando `FilterListIcon`, `ThumbDownIcon` e `ThumbUpIcon`.
- Cada ícone herda a cor do texto (`currentColor`) e é dimensionado por classes `size-*`.

---

### SI-06.0.5 — Custom-business simple group: reaction-buttons + subscribed-channels + subscription-feed

**Description:** Criar os composites de apresentação das telas sociais; recebem dados e callbacks por props — a lógica otimista e as chamadas à BFF são conectadas em SI-06.13b/SI-06.14b.

**Technical actions:**

1. Criar `components/social/reaction-buttons.tsx` per UI Contract — grupo pill like/dislike (variantes `md` vídeo e `sm` comentário), contador compacto só no like, lado ativo com ícone preenchido + `aria-pressed`, props `likeCount`, `myReaction`, `onLike`, `onDislike`, `disabled`.
2. Criar `components/subscriptions/subscribed-channels.tsx` per UI Contract — heading, linhas avatar de iniciais + nome com `<Link>` para `/channels/[nickname]`, slot para o botão "Show more channels", estado vazio.
3. Criar `components/subscriptions/subscription-feed.tsx` per UI Contract — grid de `VideoCard` (variante grid adicionada em SI-06.14a), slot para "Show more", estado vazio "No videos yet".

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `reaction-buttons.tsx` | Unit per testing-guide-next-frontend § "Client Components" — `aria-pressed` por `myReaction`, contagem compacta, callbacks, sem contador no dislike | `components/social/__tests__/reaction-buttons.test.tsx` |
| `subscribed-channels.tsx` | Unit per testing-guide-next-frontend § "Client Components" — linhas e links, estado vazio | `components/subscriptions/__tests__/subscribed-channels.test.tsx` |
| `subscription-feed.tsx` | Unit per testing-guide-next-frontend § "Client Components" — cards renderizados, estado vazio | `components/subscriptions/__tests__/subscription-feed.test.tsx` |

**Dependencies:** SI-06.0.3 (spinner nos slots de "Show more"), SI-06.0.4 (ícones de reação)

**Acceptance criteria:**

- `ReactionButtons` marca o lado ativo com `aria-pressed="true"` e mostra só a contagem de likes.
- `SubscribedChannels` lista um link por canal para `/channels/{nickname}` e mostra "You're not subscribed to any channel yet" sem itens.
- `SubscriptionFeed` mostra "No videos yet" sem itens.

---

### SI-06.1 — Sync do contrato OpenAPI e aliases sociais em `lib/api/contracts.ts`

**Description:** Trazer os endpoints sociais do backend (PR #8) para o contrato do frontend e expor aliases tipados para BFF, componentes e MSW.

**Technical actions:**

1. Rodar `scripts/sync-openapi.sh` no host e `npm run openapi:types` no container — atualiza `next-frontend/openapi.json` e `lib/api/types.gen.ts` com reações, comentários e inscrições (per `next-frontend-openapi-typing/TD-02`, `TD-03`).
2. Adicionar a `lib/api/contracts.ts` os aliases `SetReactionDto`, `ReactionState`, `ReactionValue`, `CreateCommentDto`, `Comment`, `CommentPage`, `SubscriptionState`, `SubscribedChannel`, `SubscribedChannelPage`, `PublicVideoPage` indexando `paths` (per `next-frontend-openapi-typing/TD-04`).

**Tests:** _(empty — pass-through aliases over `paths`; `tsc --noEmit` proves them)_

**Dependencies:** none

**Acceptance criteria:**

- `lib/api/types.gen.ts` contém `PUT /videos/{id}/reaction`, `GET /videos/{id}/comments`, `PUT /channels/{nickname}/subscription` e `GET /me/subscriptions/videos`.
- `VideoDetail` passa a expor `like_count`, `comment_count`, `my_reaction` e `channel.is_subscribed`/`channel.subscriber_count`.
- `npx tsc --noEmit` passa após o sync.

---

### SI-06.2 — Handlers MSW sociais (`mocks/handlers/`)

**Description:** Fake upstream dos endpoints sociais para Vitest e para o E2E (instrumentation), tipado via `paths`.

**Technical actions:**

1. Criar `mocks/handlers/comments.ts` — `GET/POST /videos/:id/comments`, `GET /comments/:id/replies`, `DELETE /comments/:id`, `PUT/DELETE /comments/:id/reaction`, com respostas tipadas pelos aliases de SI-06.1 (per `next-frontend-msw-foundation/TD-01`, `next-frontend-openapi-typing/TD-05`).
2. Estender `mocks/handlers/videos.ts` (reação de vídeo + campos sociais no detalhe) e `mocks/handlers/channels.ts` (`PUT/DELETE /channels/:nickname/subscription`, `GET /me/subscriptions`, `GET /me/subscriptions/videos`).
3. Adicionar fixtures de gatilho reservadas para cenários E2E (ex.: corpo de comentário `"rate-limit-trigger"` → 429; nickname `"missing-channel"` → 404 `CHANNEL_NOT_FOUND`) e registrar os módulos no barrel `mocks/handlers/index.ts` (per `next-frontend-msw-foundation/TD-04`).

**Tests:** _(empty — handlers are exercised by the BFF route integration tests in SI-06.4..SI-06.8)_

**Dependencies:** SI-06.1 (aliases tipam os corpos)

**Acceptance criteria:**

- Todo endpoint do §API Contracts (BFF tier) tem um handler upstream; nenhuma chamada fica "request unhandled" nos testes.
- Os corpos dos handlers falham em `tsc --noEmit` se o contrato gerado mudar.
- As fixtures de gatilho não colidem com valores usados nos testes Vitest.

---

### SI-06.3 — Helper de encaminhamento autenticado da BFF (`lib/api/forward-authed.ts`)

**Description:** Centralizar o "bearer + `withRefresh` + envelope" que toda rota social autenticada repete (per `phase-06-social-interactions-frontend/TD-05`).

**Technical actions:**

1. Criar `lib/api/forward-authed.ts` — sem sessão logada responde 401 `UNAUTHORIZED` sem chamar o upstream; com sessão, re-lê a sessão a cada tentativa, chama o upstream via `withRefresh` (per `phase-02-auth-frontend/TD-03`) e devolve o resultado tipado ou o envelope de erro como `NextResponse` com o status do upstream.
2. Expor uma variante para leituras de auth opcional (bearer só quando logado, sem 401 local) usada pelas rotas de listagem de comentários/respostas.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `lib/api/forward-authed.ts` | Integration (Vitest + MSW) — sem sessão → 401 sem chamada upstream; 401 upstream → refresh único e replay; refresh falho → 401 `UNAUTHORIZED`; erro de domínio repassado com status e envelope | `lib/api/__tests__/forward-authed.integration.test.ts` |

**Dependencies:** none

**Acceptance criteria:**

- Sem sessão, o helper responde 401 com `error: "UNAUTHORIZED"` e não faz requisição upstream.
- Com access token expirado, faz um único refresh, grava o par novo na sessão e repete a chamada uma vez.
- Erros de domínio do upstream (ex.: 409 `VIDEO_NOT_READY`) chegam ao cliente com o mesmo status e envelope.

---

### SI-06.4 — BFF Route Handler: PUT/DELETE /api/videos/[id]/reaction

**Route:** PUT, DELETE /api/videos/[id]/reaction
**Authorization:** Authenticated

**Description:** Proxy da reação do usuário a um vídeo (per `### API Contracts` → BFF tier → `#### PUT /api/videos/[id]/reaction`, `#### DELETE /api/videos/[id]/reaction`).

**Technical actions:**

1. Criar `app/api/videos/[id]/reaction/route.ts` com `PUT` (valida o corpo `SetReactionDto` e encaminha) e `DELETE`, ambos via `forwardAuthed` (per `phase-06-social-interactions-frontend/TD-05`), retornando `ReactionStateDto` pass-through.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `app/api/videos/[id]/reaction/route.ts` | Integration (Vitest + MSW) — 200 PUT/DELETE pass-through, 401 sem sessão, 400/404/409 repassados | `app/api/videos/[id]/reaction/__tests__/route.integration.test.ts` |

**Dependencies:** SI-06.1, SI-06.2, SI-06.3

**Acceptance criteria:**

- `PUT /api/videos/{id}/reaction` com `{ "value": "like" }` e sessão logada retorna `200` com `{ like_count, my_reaction: "like" }`.
- `DELETE /api/videos/{id}/reaction` retorna `200` com `my_reaction: null`.
- Sem sessão, ambos retornam `401` com `error: "UNAUTHORIZED"`.
- Vídeo não pronto retorna `409` com `error: "VIDEO_NOT_READY"`.

---

### SI-06.5 — BFF Route Handlers: comentários (listar, publicar, respostas, excluir)

**Route:** GET, POST /api/videos/[id]/comments; GET /api/comments/[id]/replies; DELETE /api/comments/[id]
**Authorization:** Anonymous para leituras; Authenticated para publicar; Author para excluir

**Description:** Proxies do thread de comentários (per `### API Contracts` → BFF tier → `#### GET/POST /api/videos/[id]/comments`, `#### GET /api/comments/[id]/replies`, `#### DELETE /api/comments/[id]`).

**Technical actions:**

1. Criar `app/api/videos/[id]/comments/route.ts` — `GET` (auth opcional, encaminha `cursor`/`limit`) e `POST` (corpo `CreateCommentDto`, `forwardAuthed`, 201 `CommentDto`; 429 repassado com status e corpo) (per `phase-06-social-interactions-frontend/TD-05`).
2. Criar `app/api/comments/[id]/replies/route.ts` — `GET` com auth opcional e `cursor`/`limit`.
3. Criar `app/api/comments/[id]/route.ts` — `DELETE` via `forwardAuthed`, 204 pass-through.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `app/api/videos/[id]/comments/route.ts` | Integration (Vitest + MSW) — GET com/sem sessão e cursor; POST 201, 401, 400, 404, 409, 429 | `app/api/videos/[id]/comments/__tests__/route.integration.test.ts` |
| `app/api/comments/[id]/replies/route.ts` | Integration (Vitest + MSW) — 200 com cursor, 404 `COMMENT_NOT_FOUND` | `app/api/comments/[id]/replies/__tests__/route.integration.test.ts` |
| `app/api/comments/[id]/route.ts` | Integration (Vitest + MSW) — 204, 401, 403 `COMMENT_ACCESS_DENIED`, 404 | `app/api/comments/[id]/__tests__/route.integration.test.ts` |

**Dependencies:** SI-06.1, SI-06.2, SI-06.3

**Acceptance criteria:**

- `GET /api/videos/{id}/comments?cursor=...` repassa o cursor e retorna `200` com `{ items, next_cursor }`; com sessão, `my_reaction` vem preenchido.
- `POST /api/videos/{id}/comments` com `{ "body": "..." }` e sessão retorna `201` com o `CommentDto` criado.
- `POST` acima do limite retorna `429` com o corpo do upstream.
- `DELETE /api/comments/{id}` pelo autor retorna `204`; por outro usuário retorna `403` com `error: "COMMENT_ACCESS_DENIED"`.
- `GET /api/comments/{id}/replies` de comentário inexistente retorna `404` com `error: "COMMENT_NOT_FOUND"`.

---

### SI-06.6 — BFF Route Handler: PUT/DELETE /api/comments/[id]/reaction

**Route:** PUT, DELETE /api/comments/[id]/reaction
**Authorization:** Authenticated

**Description:** Proxy da reação do usuário a um comentário (per `### API Contracts` → BFF tier → `#### PUT /api/comments/[id]/reaction`, `#### DELETE /api/comments/[id]/reaction`).

**Technical actions:**

1. Criar `app/api/comments/[id]/reaction/route.ts` com `PUT` (corpo `SetReactionDto`) e `DELETE`, ambos via `forwardAuthed`, retornando `ReactionStateDto` pass-through (per `phase-06-social-interactions-frontend/TD-05`).

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `app/api/comments/[id]/reaction/route.ts` | Integration (Vitest + MSW) — 200 PUT/DELETE, 401 sem sessão, 404 `COMMENT_NOT_FOUND` em placeholder, 409 | `app/api/comments/[id]/reaction/__tests__/route.integration.test.ts` |

**Dependencies:** SI-06.1, SI-06.2, SI-06.3

**Acceptance criteria:**

- `PUT /api/comments/{id}/reaction` com `{ "value": "dislike" }` retorna `200` com `{ like_count, my_reaction: "dislike" }`.
- Reação em comentário excluído (placeholder) retorna `404` com `error: "COMMENT_NOT_FOUND"`.
- Sem sessão retorna `401` com `error: "UNAUTHORIZED"`.

---

### SI-06.7 — BFF Route Handler: PUT/DELETE /api/channels/[nickname]/subscription

**Route:** PUT, DELETE /api/channels/[nickname]/subscription
**Authorization:** Authenticated (Owner não vê o botão)

**Description:** Proxy de inscrever/cancelar inscrição em um canal (per `### API Contracts` → BFF tier → `#### PUT /api/channels/[nickname]/subscription`, `#### DELETE /api/channels/[nickname]/subscription`).

**Technical actions:**

1. Criar `app/api/channels/[nickname]/subscription/route.ts` com `PUT` e `DELETE` via `forwardAuthed`, retornando `SubscriptionStateDto` pass-through (per `phase-06-social-interactions-frontend/TD-05`).

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `app/api/channels/[nickname]/subscription/route.ts` | Integration (Vitest + MSW) — 200 PUT/DELETE, 401, 404 `CHANNEL_NOT_FOUND`, 409 `SELF_SUBSCRIPTION_NOT_ALLOWED` | `app/api/channels/[nickname]/subscription/__tests__/route.integration.test.ts` |

**Dependencies:** SI-06.1, SI-06.2, SI-06.3

**Acceptance criteria:**

- `PUT /api/channels/{nickname}/subscription` com sessão retorna `200` com `{ is_subscribed: true, subscriber_count }`.
- `DELETE` retorna `200` com `is_subscribed: false`.
- Nickname desconhecido retorna `404` com `error: "CHANNEL_NOT_FOUND"`; o próprio canal retorna `409` com `error: "SELF_SUBSCRIPTION_NOT_ALLOWED"`.

---

### SI-06.8 — BFF Route Handlers: GET /api/me/subscriptions e /api/me/subscriptions/videos

**Route:** GET /api/me/subscriptions; GET /api/me/subscriptions/videos
**Authorization:** Authenticated

**Description:** Páginas seguintes da lista de canais seguidos e do feed (per `### API Contracts` → BFF tier → `#### GET /api/me/subscriptions`, `#### GET /api/me/subscriptions/videos`).

**Technical actions:**

1. Criar `app/api/me/subscriptions/route.ts` — `GET` via `forwardAuthed`, encaminha `cursor`/`limit`, retorna `SubscribedChannelPageDto` pass-through (per `phase-06-social-interactions-frontend/TD-05`).
2. Criar `app/api/me/subscriptions/videos/route.ts` — `GET` via `forwardAuthed`, encaminha `cursor`/`limit`, retorna `PublicVideoPageDto` pass-through.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `app/api/me/subscriptions/route.ts` | Integration (Vitest + MSW) — 200 com cursor, 401, 400 | `app/api/me/subscriptions/__tests__/route.integration.test.ts` |
| `app/api/me/subscriptions/videos/route.ts` | Integration (Vitest + MSW) — 200 com cursor, 401, 400 | `app/api/me/subscriptions/videos/__tests__/route.integration.test.ts` |

**Dependencies:** SI-06.1, SI-06.2, SI-06.3

**Acceptance criteria:**

- `GET /api/me/subscriptions?cursor=...` com sessão retorna `200` com `{ items, next_cursor }` do upstream.
- `GET /api/me/subscriptions/videos?cursor=...` com sessão retorna `200` com `{ items, next_cursor }`.
- Sem sessão, ambos retornam `401` com `error: "UNAUTHORIZED"`.

---

### SI-06.9 — Retorno pós-login via `?next=` (relativo apenas)

**Description:** Fazer o login devolver o usuário à página de onde veio, base dos controles sociais para anônimos e do guard de `/subscriptions` (per `phase-06-social-interactions-frontend/TD-03`).

**Technical actions:**

1. Criar `lib/auth/safe-next.ts` — aceita apenas caminhos relativos ao mesmo origin (começa com `/`, não com `//` nem `/\`); qualquer outro valor vira `null`.
2. Atualizar `app/(auth)/login/page.tsx` e `components/auth/login-form.tsx` — ler `next` dos search params, e após o 200 de `POST /api/auth/login` navegar para o `next` válido (mantendo o `router.refresh()` atual); sem `next` válido o comportamento atual não muda.
3. Criar `lib/auth/login-href.ts` (ou equivalente) que monta `/login?next=<caminho atual>` para os controles sociais e o guard da página.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `lib/auth/safe-next.ts` | Unit — aceita `/watch/abc`, rejeita `//evil.com`, `https://evil.com`, `/\evil`, vazio | `lib/auth/__tests__/safe-next.test.ts` |
| `components/auth/login-form.tsx` | Unit (jsdom, mock `next/navigation`) — com `next` válido navega para ele após 200; com `next` inválido mantém o fluxo atual | `components/auth/__tests__/login-form.test.tsx` |

**Dependencies:** none

**Acceptance criteria:**

- Login bem-sucedido em `/login?next=/watch/abc` leva a `/watch/abc`.
- `/login?next=//evil.com` e `/login?next=https://evil.com` mantêm o destino padrão (sem open redirect).
- Login sem `next` mantém o comportamento atual.

---

### SI-06.10 — Update Strategy for Social Mutations in the UI (Setup)

**Frontend Runtime spec:** see `## Technical Specifications` → `### Frontend Runtime` → `#### phase-06-social-interactions-frontend/TD-01 — Update Strategy for Social Mutations in the UI`

**Technical actions:**

1. Implementar o **Setup snippet** byte-verbatim em `components/social/use-optimistic-toggle.ts` (hook client-side: `useOptimistic` dentro de `startTransition`, valores do servidor vencem, reversão no erro), completando o boilerplate derivável (`"use client"`, imports de `react`, tipo genérico, callback `onError`) (per `phase-06-social-interactions-frontend/TD-01`).

**Dependencies:** —

**Tests:** _(empty — Setup SI; smoke-gated by AC; behavior tests live in Migration + Verification SIs)_

**Acceptance criteria:**

- O conteúdo F2 do snippet (`useOptimistic(confirmed)`, `startTransition` com `setShown(next)` antes do `await send()`, `setConfirmed(server)` após `res.ok`) está em `components/social/use-optimistic-toggle.ts`.
- O app compila e a página `/watch/[publicId]` carrega sem erro de runtime ligado ao hook.

---

### SI-06.11 — Update Strategy for Social Mutations in the UI (Verification)

**Frontend Runtime spec:** see `## Technical Specifications` → `### Frontend Runtime` → `#### phase-06-social-interactions-frontend/TD-01 — Update Strategy for Social Mutations in the UI` → Verificação

**Technical actions:**

1. Adicionar o teste unitário do hook listado em Verificação (jsdom): flip imediato, valor do servidor substitui o palpite otimista, reversão + `onError` em não-2xx, cliques rápidos terminam no estado final do servidor.

**Dependencies:** SI-06.10

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `use-optimistic-toggle` (verification surface) | Unit (jsdom, `renderHook`) per testing-guide-next-frontend § "Custom hooks" — assertions enumerated in Verificação | `components/social/__tests__/use-optimistic-toggle.test.tsx` |

**Acceptance criteria:**

- O teste prova que o valor exibido muda antes da resposta e termina igual ao corpo do servidor.
- O teste prova a reversão ao valor confirmado quando a resposta não é 2xx.

---

### SI-06.12 — Formatadores de contagem social (`lib/format.ts`)

**Description:** Rótulos de contagem que as telas sociais exibem: cabeçalho de comentários em número completo e inscritos em formato compacto (per `phase-06-social-interactions-frontend/TD-01` revision; `phase-05-video-watch-frontend/TD-02` revision).

**Technical actions:**

1. Adicionar a `lib/format.ts` `formatCommentCount(n)` — `Intl.NumberFormat('en')` completo com singular/plural ("1 Comment", "4,256 Comments").
2. Adicionar `formatSubscribers(n)` — reaproveita `formatCompactCount` ("9.88K subscribers", "1 subscriber").

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `lib/format.ts` | Unit — 0/1/plural, separador de milhar, compacto de inscritos | `lib/__tests__/format.test.ts` |

**Dependencies:** none

**Acceptance criteria:**

- `formatCommentCount(4256)` retorna `"4,256 Comments"` e `formatCommentCount(1)` retorna `"1 Comment"`.
- `formatSubscribers(9880)` retorna `"9.88K subscribers"` e `formatSubscribers(1)` retorna `"1 subscriber"`.

---

### SI-06.13.0 — Drift audit: Página de visualização do vídeo — interações sociais

**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=152-2219
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Página de visualização do vídeo — interações sociais`

**Technical actions:**

1. **Drift audit** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=152-2219
   - Reused DS components: [`components/ui/button.tsx`, `components/social/reaction-buttons.tsx`, `components/icons/thumb-up-icon.tsx`, `components/icons/thumb-down-icon.tsx`, `components/icons/filter-list-icon.tsx`, `components/ui/textarea.tsx`, `components/ui/avatar.tsx`]
   - Server-connected component names (no endpoints/auth/errors): [Button "Subscribe", like counter, dislike button, Comment input row, comment, thumb up button — comment, thumb down button — comment]
   - Target paths (read-only context for audit; no writes here): `app/watch/[publicId]/page.tsx` + `components/video/video-info.tsx` + `components/social/*.tsx` + `components/comments/*.tsx`

   For each component in the Reused DS list, perform value-level diff against the file on disk and classify per the 4-value status enum (`alinhado` / `drift menor` / `drift relevante` / `componente ausente`). Compose Decision per default policy (see `.claude/skills/plan-build/references/frontend-drift-report-schema.md` § Default decisions per status). Read prior sections of `frontend-drift-report.md` to build `prior_decisions`; populate `Prior` column with CONFLICT detection. Write a `## Screen: watch-social — audited at SI-06.13.0 ({YYYY-MM-DD})` section to `frontend-drift-report.md`. **No code edits — verifiable via `git diff` at SI end.**

**Dependencies:** SI-06.0.1, SI-06.0.2, SI-06.0.4, SI-06.0.5

**Tests:** _(empty — audit-only; the report is the deliverable)_

**Acceptance criteria:**

- `frontend-drift-report.md` existe na pasta do plano com a seção `## Screen: watch-social` datada da execução atual.
- Cada componente da lista Reused DS tem exatamente uma linha na tabela, com a coluna Decision preenchida conforme o status.
- Toda decisão `exception` traz uma justificativa de uma linha.
- `git diff --name-only HEAD -- next-frontend` fica vazio ao fim do SI.

---

### SI-06.13a — Tela de Página de visualização do vídeo — interações sociais (visual shell)

**Route:** /watch/[publicId]
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=152-2219
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Página de visualização do vídeo — interações sociais`
**Drift Report:** see `frontend-drift-report.md` → `## Screen: watch-social`

**Technical actions:**

1. **Apply drift decisions** — read the Drift Report section for this screen. For each row, parse the Decision column and apply per the verb body (`auto-Edit` → Edit on the named DS file; `create` → create the file; `exception`/`skip` → no-op; `CONFLICT: ...;` → strip the prefix and apply the verb). No drift detection or auto-judgment in this step.

2. **Visual shell generation** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=152-2219
   - Reused DS components: [`components/ui/button.tsx`, `components/social/reaction-buttons.tsx`, `components/icons/thumb-up-icon.tsx`, `components/icons/thumb-down-icon.tsx`, `components/icons/filter-list-icon.tsx`, `components/ui/textarea.tsx`, `components/ui/avatar.tsx`, `components/ui/alert-dialog.tsx`] _(now reflecting any DS edits from action 1)_
   - Server-connected component names (no endpoints/auth/errors): [Button "Subscribe", like counter, dislike button, Comment input row, comment, thumb up button — comment, thumb down button — comment]
   - Target paths: `components/video/video-info.tsx` (subscriber count + Subscribe slot + reaction slot), `components/social/subscribe-button.tsx`, `components/comments/comments-section.tsx`, `components/comments/comment-form.tsx`, `components/comments/comment-item.tsx`, `components/comments/comment-list.tsx` — including the undrawn pieces of the UI Contract (replies indent, "N replies", "Show more comments", Delete + confirm dialog, "Comment deleted" placeholder, empty and anonymous states) built from the same primitives *(per phase-06-social-interactions-frontend/TD-02 revision)*

**Dependencies:** SI-06.13.0 + SI-06.0.1, SI-06.0.2, SI-06.0.4, SI-06.0.5

**Tests:** _(empty — shell smoke-gated by build AC; Unit tests live in SI-Xb; E2E in /plan-test-specs spec)_

**Acceptance criteria:**

- Todos os arquivos-alvo existem, exportam os componentes esperados e compilam com `npx tsc --noEmit`.
- A renderização segue o nó Figma 152:2219 dentro da tolerância do conjunto de componentes DS.
- Nenhum import de runtime além da lista Reused DS (o shell fica apenas visual).

---

### SI-06.13b — Tela de Página de visualização do vídeo — interações sociais (lógica & wiring)

**Test Specs:** see `next-frontend/specs/watch-social.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Página de visualização do vídeo — interações sociais`

_Auto-split rationale: original SI-Xb would have 9 Technical actions; split per "complex state setup" boundary — this SI wires the reaction group and Subscribe; SI-06.13c wires the comments section._

**Technical actions:**

1. **Route guard application** — per UI Contract `**Auth requirement:**` (Mixed): the page stays public; for anonymous viewers the reaction and Subscribe controls render as links to `/login?next=/watch/{publicId}` (SI-06.9 helper); Subscribe is not rendered when `session.channelSlug === video.channel.nickname` *(per phase-06-social-interactions-frontend/TD-03 and revision)*.
2. **Rendering strategy application** — `app/watch/[publicId]/page.tsx` passes the `VideoDetail` social fields (`like_count`, `my_reaction`, `channel.subscriber_count`, `channel.is_subscribed`) to the client controls; the like/dislike group is not rendered while `processing_status` is not `ready` *(per phase-06-social-interactions-frontend/TD-02 revision)*.
3. **Endpoint wiring** — `components/social/reaction-buttons.tsx` (video) and `components/social/subscribe-button.tsx` use `useOptimisticToggle` (SI-06.10) over `PUT/DELETE /api/videos/[id]/reaction` and `PUT/DELETE /api/channels/[nickname]/subscription`, typed by the SI-06.1 aliases; the subscriber count label uses `formatSubscribers` (SI-06.12) *(per phase-06-social-interactions-frontend/TD-01)*.
4. **Error mapping** — per UI Contract `**Error Catalog → UX mapping:**`: `UNAUTHORIZED` → navigate to `/login?next=`; `VIDEO_NOT_FOUND`/`CHANNEL_NOT_FOUND` → inline message next to the control after the optimistic revert.

**Dependencies:**

- `SI-06.13a` (visual shell must exist before wiring).
- Backend SIs: `SI-06.4`, `SI-06.7` (BFF routes); `SI-06.9` (login `next`); `SI-06.10` (optimistic hook); `SI-06.12` (formatters).
- Shared-types SI: `SI-06.1`.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `components/social/subscribe-button.tsx` | Unit per testing-guide-next-frontend § "Client Components" — optimistic Subscribe/Subscribed + count ±1, server values win, revert + inline message on error, anonymous renders login link, hidden for owner | `components/social/__tests__/subscribe-button.test.tsx` |
| `components/social/reaction-buttons.tsx` (video wiring) | Unit per testing-guide-next-frontend § "Client Components" — set/switch/clear via PUT/DELETE with MSW, `UNAUTHORIZED` → login navigation | `components/social/__tests__/video-reactions.test.tsx` |

**Acceptance criteria:**

- Clicar "Like" num vídeo pronto, logado, marca o botão como pressionado imediatamente e o `like_count` final é o devolvido pelo servidor.
- Clicar "Subscribe" muda para "Subscribed" e soma 1 aos inscritos antes da resposta; um erro reverte o estado e mostra a mensagem inline.
- Visitante anônimo que clica em Like ou Subscribe vai para `/login?next=/watch/{publicId}`.
- O dono do canal não vê o botão Subscribe; a contagem de inscritos continua visível.
- Num vídeo com `processing_status` diferente de `ready`, o grupo like/dislike não é renderizado.

---

### SI-06.13c — Tela de Página de visualização do vídeo — seção de comentários (auto-split from SI-06.13b by /plan-build)

**Test Specs:** see `next-frontend/specs/watch-comments.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Página de visualização do vídeo — interações sociais`

_Auto-split rationale: original SI-Xb would have 9 Technical actions; split per "complex state setup" boundary — comments section (list, form, replies, delete, comment reactions)._

**Technical actions:**

1. **Rendering strategy application** — `app/watch/[publicId]/page.tsx` streams the first page of roots (`GET /videos/{id}/comments` via `upstream`, uncached, bearer when logged in) inside a `<Suspense>` boundary with a skeleton; the section is not rendered while `processing_status` is not `ready` *(per phase-06-social-interactions-frontend/TD-02 and revision)*.
2. **Endpoint wiring — reads** — `components/comments/comment-list.tsx` appends roots via `GET /api/videos/[id]/comments?cursor=` ("Show more comments") and lazily loads replies via `GET /api/comments/[id]/replies` on first "N replies" expand *(per phase-06-social-interactions-frontend/TD-02 revision)*.
3. **Endpoint wiring — writes** — `components/comments/comment-form.tsx` posts roots/replies to `POST /api/videos/[id]/comments` and inserts the returned `CommentDto` only after the 201; Delete opens the alert dialog and calls `DELETE /api/comments/[id]` (remove item, or placeholder "Comment deleted" when it has replies); the header uses `formatCommentCount` with local +1/−1; comment reactions use `ReactionButtons` (`sm`) + `useOptimisticToggle` over `PUT/DELETE /api/comments/[id]/reaction` *(per phase-06-social-interactions-frontend/TD-01 and revisions)*.
4. **Error mapping** — per UI Contract `**Error Catalog → UX mapping:**`: 429 → "You're commenting too fast — try again in a moment."; `COMMENT_NOT_FOUND` → inline message and drop the item; `COMMENT_ACCESS_DENIED` → message in the dialog; `UNAUTHORIZED` → `/login?next=`.
5. **Client-side validation mirror** — `body` trimmed 1–2000 characters: Comment button disabled while invalid, counter near the limit; anonymous viewers see a generic avatar + "Sign in to comment" link instead of the field *(per phase-06-social-interactions-frontend/TD-01, TD-03 revisions)*.

**Dependencies:**

- `SI-06.13a` (visual shell must exist before wiring).
- Backend SIs: `SI-06.5`, `SI-06.6` (BFF routes); `SI-06.9` (login `next`); `SI-06.10` (optimistic hook); `SI-06.12` (formatters).
- Shared-types SI: `SI-06.1`.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `components/comments/comment-form.tsx` | Unit per testing-guide-next-frontend § "Client Components" — submit happy path (insert after 201, header +1), 429 message keeps body, validation 1–2000, reply mode sends `parent_id`, anonymous link | `components/comments/__tests__/comment-form.test.tsx` |
| `components/comments/comment-list.tsx` | Unit per testing-guide-next-frontend § "Client Components" — "Show more comments" appends with cursor, "N replies" lazy-loads once, delete removes or turns into placeholder after 204, empty state | `components/comments/__tests__/comment-list.test.tsx` |
| `components/comments/comment-item.tsx` | Unit per testing-guide-next-frontend § "Client Components" — Delete only for the author, placeholder without actions, Reply only on roots, comment reaction toggle | `components/comments/__tests__/comment-item.test.tsx` |

**Acceptance criteria:**

- Publicar um comentário logado insere-o no topo só após o `201` e o cabeçalho passa de "N Comments" para "N+1 Comments".
- Acima do limite de comentários aparece "You're commenting too fast — try again in a moment." e o texto digitado permanece no campo.
- "Show more comments" acrescenta a próxima página; "N replies" carrega as respostas uma vez e recolhe no segundo clique.
- O autor confirma a exclusão e o comentário some; uma raiz com respostas vira "Comment deleted" e mantém as respostas.
- Visitante anônimo vê "Sign in to comment", que leva a `/login?next=/watch/{publicId}`.
- O botão Comment fica desabilitado com corpo vazio (após trim) ou com mais de 2.000 caracteres.

---

### SI-06.14.0 — Drift audit: Área de inscrições (feed dos canais seguidos)

**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Área de inscrições (feed dos canais seguidos)`

**Technical actions:**

1. **Drift audit** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948 (channel list reference: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-959)
   - Reused DS components: [`components/subscriptions/subscribed-channels.tsx`, `components/subscriptions/subscription-feed.tsx`, `components/video/video-card.tsx`, `components/ui/avatar.tsx`, `components/ui/spinner.tsx`, `components/ui/button.tsx`]
   - Server-connected component names (no endpoints/auth/errors): [Subscribed channels list, Subscription feed grid]
   - Target paths (read-only context for audit; no writes here): `app/subscriptions/page.tsx` + `components/subscriptions/*.tsx` + `components/video/video-card.tsx` + `app/layout.tsx`

   For each component in the Reused DS list, perform value-level diff against the file on disk and classify per the 4-value status enum (`alinhado` / `drift menor` / `drift relevante` / `componente ausente`) — the grid variant missing from `components/video/video-card.tsx` is expected `drift relevante`. Compose Decision per default policy (see `.claude/skills/plan-build/references/frontend-drift-report-schema.md` § Default decisions per status). Read prior sections of `frontend-drift-report.md` to build `prior_decisions`; populate `Prior` column with CONFLICT detection. Write a `## Screen: subscriptions — audited at SI-06.14.0 ({YYYY-MM-DD})` section to `frontend-drift-report.md`. **No code edits — verifiable via `git diff` at SI end.**

**Dependencies:** SI-06.0.3, SI-06.0.5

**Tests:** _(empty — audit-only; the report is the deliverable)_

**Acceptance criteria:**

- `frontend-drift-report.md` tem a seção `## Screen: subscriptions` datada da execução atual.
- Cada componente da lista Reused DS tem exatamente uma linha, com Decision preenchida conforme o status.
- Toda decisão `exception` traz uma justificativa de uma linha.
- `git diff --name-only HEAD -- next-frontend` fica vazio ao fim do SI.

---

### SI-06.14a — Tela de Área de inscrições (feed dos canais seguidos) (visual shell)

**Route:** /subscriptions
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Área de inscrições (feed dos canais seguidos)`
**Drift Report:** see `frontend-drift-report.md` → `## Screen: subscriptions`

**Technical actions:**

1. **Apply drift decisions** — read the Drift Report section for this screen. For each row, parse the Decision column and apply per the verb body (`auto-Edit` → Edit on the named DS file — e.g., add the "grid" variant to `components/video/video-card.tsx` keeping the duration badge *(per phase-06-social-interactions-frontend/TD-04 revision)*; `create` → create the file; `exception`/`skip` → no-op; `CONFLICT: ...;` → strip the prefix and apply the verb).

2. **Visual shell generation** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948
   - Reused DS components: [`components/subscriptions/subscribed-channels.tsx`, `components/subscriptions/subscription-feed.tsx`, `components/video/video-card.tsx`, `components/ui/avatar.tsx`, `components/ui/spinner.tsx`, `components/ui/button.tsx`] _(now reflecting any DS edits from action 1)_
   - Server-connected component names (no endpoints/auth/errors): [Subscribed channels list, Subscription feed grid]
   - Target paths: `app/subscriptions/page.tsx`, `components/layout/header-strip.tsx` (logo → `/` + "Subscriptions" link slot, rendered from `app/layout.tsx`) *(per phase-06-social-interactions-frontend/TD-04 revision)*

**Dependencies:** SI-06.14.0 + SI-06.0.3, SI-06.0.5

**Tests:** _(empty — shell smoke-gated by build AC; Unit tests live in SI-Xb; E2E in /plan-test-specs spec)_

**Acceptance criteria:**

- `app/subscriptions/page.tsx` e `components/layout/header-strip.tsx` existem, exportam os componentes esperados e compilam.
- `VideoCard` tem a variante "grid" (avatar 40 px, nome do canal, badge de duração) sem quebrar a variante "list" usada na sidebar.
- A renderização segue a referência 143:948 dentro da tolerância do conjunto DS.

---

### SI-06.14b — Tela de Área de inscrições (feed dos canais seguidos) (lógica & wiring)

**Test Specs:** see `next-frontend/specs/subscriptions.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Área de inscrições (feed dos canais seguidos)`

**Technical actions:**

1. **Route guard application** — per UI Contract `**Auth requirement:**` (Authenticated): `app/subscriptions/page.tsx` reads the session and calls `redirect('/login?next=/subscriptions')` without one, and does the same when either upstream read returns 401 *(per phase-06-social-interactions-frontend/TD-04)*.
2. **Rendering strategy application** — async Server Component: `GET /me/subscriptions` and `GET /me/subscriptions/videos` (first pages, uncached, bearer) via `upstream`; the header strip in `app/layout.tsx` shows the "Subscriptions" link only for signed-in sessions *(per phase-06-social-interactions-frontend/TD-04 and revision)*.
3. **Endpoint wiring** — "Show more channels" calls `GET /api/me/subscriptions?cursor=`, the feed "Show more" calls `GET /api/me/subscriptions/videos?cursor=`; both append items and show `Spinner` while pending; cards map `PublicVideo` to the VideoCard grid variant with `formatViews`/`formatRelativeDate`.
4. **Error mapping** — per UI Contract `**Error Catalog → UX mapping:**`: `UNAUTHORIZED` → navigate to `/login?next=/subscriptions`; other errors keep loaded items and show "Couldn't load more" next to the button.

**Dependencies:**

- `SI-06.14a` (visual shell must exist before wiring).
- Backend SIs: `SI-06.8` (BFF routes); `SI-06.9` (login `next`).
- Shared-types SI: `SI-06.1`.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `components/subscriptions/subscribed-channels.tsx` (wiring) | Unit per testing-guide-next-frontend § "Client Components" — "Show more channels" appends with cursor, spinner while pending, hidden without `next_cursor`, error keeps items | `components/subscriptions/__tests__/subscribed-channels-more.test.tsx` |
| `components/subscriptions/subscription-feed.tsx` (wiring) | Unit per testing-guide-next-frontend § "Client Components" — "Show more" appends cards, `UNAUTHORIZED` → login navigation | `components/subscriptions/__tests__/subscription-feed-more.test.tsx` |
| `components/layout/header-strip.tsx` | Unit per testing-guide-next-frontend § "Client Components" — "Subscriptions" link only when logged in | `components/layout/__tests__/header-strip.test.tsx` |

**Acceptance criteria:**

- Visitante anônimo que abre `/subscriptions` é redirecionado para `/login?next=/subscriptions`.
- Usuário logado vê seus canais seguidos e o feed dos canais, mais recentes primeiro.
- "Show more" acrescenta a próxima página e some quando não há `next_cursor`.
- Usuário sem inscrições vê "You're not subscribed to any channel yet".
- O link "Subscriptions" aparece no topo apenas para usuários logados.

---

## Technical Specifications

### API Contracts

> _BFF tier — frontend-exposed contract. The browser calls the FE-facing route; the route proxies the upstream per the project's documented BFF architecture (`next-frontend/CLAUDE.md` § "Talking to the NestJS API"). Contract source: `nestjs-project/openapi.json` synced to `next-frontend/openapi.json` → `lib/api/types.gen.ts` → aliases in `lib/api/contracts.ts` (SI-06.1). Upstream `{id}` on `/videos/...` is the 11-char `public_id`; on `/comments/...` it is the comment uuid; `{nickname}` is the channel handle. Domain error bodies use `ApiErrorEnvelope` `{ statusCode, error, message }` (phase-02-auth/TD-07). Every authenticated route below delegates to one shared forwarding helper (SI-06.3) that adds the bearer, wraps the upstream call in `withRefresh` and passes the error envelope through *(per phase-06-social-interactions-frontend/TD-05)*._

#### RSC server-side reads — `/watch/[publicId]` (SI-06.13b, SI-06.13c)

No FE-facing route: the async Server Component calls `upstream` directly, uncached *(per phase-05-video-watch-frontend/TD-02)*. Bearer sent only when the session `isLoggedIn`; no refresh in RSC (expired token → anonymous read — known gap accepted at phase-05 /plan-build) *(per phase-05-video-watch-frontend/TD-02)*.

- `GET /videos/{id}` → `VideoDetailDto`, now carrying `like_count`, `comment_count`, `my_reaction`, `channel.subscriber_count` and `channel.is_subscribed` *(derived: project contract source)*; the social controls are seeded from these fields *(per phase-06-social-interactions/TD-08)*.
- `GET /videos/{id}/comments` (no cursor) → `CommentPageDto` `{ items: CommentDto[], next_cursor }` — first page of roots, newest first, rendered inside a `<Suspense>` boundary *(derived: project contract source; per phase-06-social-interactions-frontend/TD-02)*. Not requested while `processing_status` is not `ready` *(per phase-06-social-interactions-frontend/TD-02 revision)*.

---

#### RSC server-side reads — `/subscriptions` (SI-06.14b)

Page-level guard: no logged-in session → `redirect('/login?next=/subscriptions')`; an upstream 401 on either read (expired token, RSC cannot refresh) is treated the same way *(per phase-06-social-interactions-frontend/TD-04)*.

- `GET /me/subscriptions` (no cursor) → `SubscribedChannelPageDto` `{ items: SubscribedChannelDto[], next_cursor }` *(derived: project contract source)*.
- `GET /me/subscriptions/videos` (no cursor) → `PublicVideoPageDto` `{ items: PublicVideoDto[], next_cursor }` *(derived: project contract source)*.

**Request headers (both reads):**
- Authorization: Bearer {session.accessToken}, required upstream *(derived: project contract source)*.

---

#### PUT /api/videos/[id]/reaction (SI-06.4)

**forwards-to:** `PUT /videos/{id}/reaction` *(derived: project contract source)*

**Request headers:**
- Content-Type: application/json *(derived: project contract source)*
- Authorization: Bearer {session.accessToken}, required upstream; added by the BFF with `withRefresh` *(per phase-02-auth-frontend/TD-03; per phase-06-social-interactions-frontend/TD-05)*

**Request body:** `SetReactionDto` *(derived: project contract source — fields per source; not re-spelled to avoid duplication)*

**Response 200 (FE-facing):** `ReactionStateDto` `{ like_count, my_reaction }` — pass-through *(derived: project contract source; reshape: none)*; the client replaces its optimistic state with these values *(per phase-06-social-interactions-frontend/TD-01)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no logged-in session (the BFF answers without calling upstream) or refresh failed — envelope produced by `withRefresh` *(per phase-02-auth-frontend/TD-03)*
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*
- 404 VIDEO_NOT_FOUND: pass-through *(derived: project contract source)*
- 409 VIDEO_NOT_READY: pass-through *(derived: project contract source)*

---

#### DELETE /api/videos/[id]/reaction (SI-06.4)

**forwards-to:** `DELETE /videos/{id}/reaction` *(derived: project contract source)*

**Request headers:**
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` *(per phase-06-social-interactions-frontend/TD-05)*

**Request body:** none *(derived: project contract source)*

**Response 200 (FE-facing):** `ReactionStateDto` `{ like_count, my_reaction }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 404 VIDEO_NOT_FOUND: pass-through *(derived: project contract source)*
- 409 VIDEO_NOT_READY: pass-through *(derived: project contract source)*

---

#### GET /api/videos/[id]/comments (SI-06.5)

**forwards-to:** `GET /videos/{id}/comments` *(derived: project contract source)*

Called by "Show more comments" with the previous page's `next_cursor` *(per phase-06-social-interactions-frontend/TD-02)*.

**Request headers:**
- Authorization: Bearer {session.accessToken}, added only when logged in (fills `my_reaction`); optional upstream *(derived: project contract source)*

**Request query parameters:** `cursor`, `limit` — forwarded as received *(derived: project contract source)*

**Response 200 (FE-facing):** `CommentPageDto` `{ items, next_cursor }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*
- 404 VIDEO_NOT_FOUND: pass-through *(derived: project contract source)*

---

#### POST /api/videos/[id]/comments (SI-06.5)

**forwards-to:** `POST /videos/{id}/comments` *(derived: project contract source)*

Posts a root comment, or a reply when `parent_id` is set; the client inserts the returned comment only after this 201 *(per phase-06-social-interactions-frontend/TD-01)*.

**Request headers:**
- Content-Type: application/json *(derived: project contract source)*
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` (replays only after a 401, so no duplicate comment) *(per phase-06-social-interactions-frontend/TD-05)*

**Request body:** `CreateCommentDto` *(derived: project contract source — fields per source; not re-spelled to avoid duplication)*

**Response 201 (FE-facing):** `CommentDto` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*
- 404 VIDEO_NOT_FOUND / COMMENT_NOT_FOUND: pass-through *(derived: project contract source)*
- 409 VIDEO_NOT_READY: pass-through *(derived: project contract source)*
- 429 (no domain `error` code — throttler body): pass-through status and body *(derived: project contract source)*

---

#### GET /api/comments/[id]/replies (SI-06.5)

**forwards-to:** `GET /comments/{id}/replies` *(derived: project contract source)*

Called by the "N replies" toggle on first expand and by its "Show more replies" continuation *(per phase-06-social-interactions-frontend/TD-02 revision)*.

**Request headers:**
- Authorization: Bearer {session.accessToken}, added only when logged in; optional upstream *(derived: project contract source)*

**Request query parameters:** `cursor`, `limit` — forwarded as received *(derived: project contract source)*

**Response 200 (FE-facing):** `CommentPageDto` `{ items, next_cursor }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*
- 404 COMMENT_NOT_FOUND: pass-through *(derived: project contract source)*

---

#### DELETE /api/comments/[id] (SI-06.5)

**forwards-to:** `DELETE /comments/{id}` *(derived: project contract source)*

Called after the author confirms the delete dialog; the client removes the item (or turns a root with replies into the "Comment deleted" placeholder) only after the 204 *(per phase-06-social-interactions-frontend/TD-01; TD-02 revision)*.

**Request headers:**
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` *(per phase-06-social-interactions-frontend/TD-05)*

**Request body:** none *(derived: project contract source)*

**Response 204 (FE-facing):** No content — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 403 COMMENT_ACCESS_DENIED: pass-through *(derived: project contract source)*
- 404 COMMENT_NOT_FOUND: pass-through *(derived: project contract source)*

---

#### PUT /api/comments/[id]/reaction (SI-06.6)

**forwards-to:** `PUT /comments/{id}/reaction` *(derived: project contract source)*

**Request headers:**
- Content-Type: application/json *(derived: project contract source)*
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` *(per phase-06-social-interactions-frontend/TD-05)*

**Request body:** `SetReactionDto` *(derived: project contract source — fields per source; not re-spelled to avoid duplication)*

**Response 200 (FE-facing):** `ReactionStateDto` `{ like_count, my_reaction }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*
- 404 COMMENT_NOT_FOUND: pass-through *(derived: project contract source)*
- 409 VIDEO_NOT_READY: pass-through *(derived: project contract source)*

---

#### DELETE /api/comments/[id]/reaction (SI-06.6)

**forwards-to:** `DELETE /comments/{id}/reaction` *(derived: project contract source)*

**Request headers:**
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` *(per phase-06-social-interactions-frontend/TD-05)*

**Request body:** none *(derived: project contract source)*

**Response 200 (FE-facing):** `ReactionStateDto` `{ like_count, my_reaction }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 404 COMMENT_NOT_FOUND: pass-through *(derived: project contract source)*
- 409 VIDEO_NOT_READY: pass-through *(derived: project contract source)*

---

#### PUT /api/channels/[nickname]/subscription (SI-06.7)

**forwards-to:** `PUT /channels/{nickname}/subscription` *(derived: project contract source)*

**Request headers:**
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` *(per phase-06-social-interactions-frontend/TD-05)*

**Request body:** none *(derived: project contract source)*

**Response 200 (FE-facing):** `SubscriptionStateDto` `{ is_subscribed, subscriber_count }` — pass-through *(derived: project contract source; reshape: none)*; replaces the optimistic state *(per phase-06-social-interactions-frontend/TD-01)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 404 CHANNEL_NOT_FOUND: pass-through *(derived: project contract source)*
- 409 SELF_SUBSCRIPTION_NOT_ALLOWED: pass-through *(derived: project contract source)* — not reachable from the UI, the button is hidden for the owner *(per phase-06-social-interactions-frontend/TD-03 revision)*

---

#### DELETE /api/channels/[nickname]/subscription (SI-06.7)

**forwards-to:** `DELETE /channels/{nickname}/subscription` *(derived: project contract source)*

**Request headers:**
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` *(per phase-06-social-interactions-frontend/TD-05)*

**Request body:** none *(derived: project contract source)*

**Response 200 (FE-facing):** `SubscriptionStateDto` `{ is_subscribed, subscriber_count }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 404 CHANNEL_NOT_FOUND: pass-through *(derived: project contract source)*

---

#### GET /api/me/subscriptions (SI-06.8)

**forwards-to:** `GET /me/subscriptions` *(derived: project contract source)*

Called by "Show more channels" with the previous `next_cursor` *(per phase-06-social-interactions-frontend/TD-04 revision)*.

**Request headers:**
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` *(per phase-06-social-interactions-frontend/TD-05)*

**Request query parameters:** `cursor`, `limit` — forwarded as received *(derived: project contract source)*

**Response 200 (FE-facing):** `SubscribedChannelPageDto` `{ items, next_cursor }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*

---

#### GET /api/me/subscriptions/videos (SI-06.8)

**forwards-to:** `GET /me/subscriptions/videos` *(derived: project contract source)*

Called by the feed's "Show more" with the previous `next_cursor` *(per phase-06-social-interactions-frontend/TD-04)*.

**Request headers:**
- Authorization: Bearer {session.accessToken}, required upstream; `withRefresh` *(per phase-06-social-interactions-frontend/TD-05)*

**Request query parameters:** `cursor`, `limit` — forwarded as received *(derived: project contract source)*

**Response 200 (FE-facing):** `PublicVideoPageDto` `{ items, next_cursor }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 UNAUTHORIZED: no session or refresh failed *(per phase-02-auth-frontend/TD-03)*
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*

---

#### Login return-to — `/login?next=` (SI-06.9)

No new route. `POST /api/auth/login` is unchanged; after its 200 the login form navigates to `next` when it is a same-origin relative path (starts with `/`, not `//`), otherwise to the current default landing *(per phase-06-social-interactions-frontend/TD-03)*.

### Authorization Matrix

FE-facing surfaces of this slice; the upstream rules are owned by the sibling slice (`phase-06-social-interactions` Authorization Matrix, write rule per phase-06-social-interactions/TD-03 and TD-06 revisions). "Owner" = logged-in session whose `channelSlug` equals the video's `channel.nickname`; "Author" = the logged-in user who wrote the comment.

| Endpoint / surface | Anonymous | Authenticated | Owner / Author |
|--------------------|-----------|---------------|----------------|
| Social controls on `/watch/[publicId]` (reactions, comment form, Reply, Subscribe) rendered | ✓ — click goes to `/login?next=` *(per phase-06-social-interactions-frontend/TD-03)* | ✓ | ✓ (Subscribe hidden for the Owner *(per phase-06-social-interactions-frontend/TD-03 revision)*; reactions + comments hidden while not `ready` *(per phase-06-social-interactions-frontend/TD-02 revision)*) |
| PUT / DELETE /api/videos/[id]/reaction | ✗ (401) | ✓ | ✓ |
| GET /api/videos/[id]/comments | ✓ (`my_reaction` null) | ✓ | ✓ |
| POST /api/videos/[id]/comments | ✗ (401) | ✓ | ✓ |
| GET /api/comments/[id]/replies | ✓ | ✓ | ✓ |
| DELETE /api/comments/[id] — "Delete" button rendered | ✗ (401, button hidden) | ✗ (403, button hidden) | ✓ Author only |
| PUT / DELETE /api/comments/[id]/reaction | ✗ (401) | ✓ | ✓ |
| PUT /api/channels/[nickname]/subscription | ✗ (401) | ✓ | ✗ (409, button hidden) |
| DELETE /api/channels/[nickname]/subscription | ✗ (401) | ✓ | — (never subscribed) |
| `/subscriptions` page, GET /api/me/subscriptions, GET /api/me/subscriptions/videos | ✗ (page redirects to `/login?next=/subscriptions`; routes 401) *(per phase-06-social-interactions-frontend/TD-04)* | ✓ | ✓ |
| "Subscriptions" link in the header strip | ✗ (hidden) | ✓ | ✓ *(per phase-06-social-interactions-frontend/TD-04 revision)* |

### Error Catalog

No new error codes; this slice consumes the upstream codes (envelope per phase-02-auth/TD-07) and the BFF's own 401 from `withRefresh`.

| errorCode | HTTP | Trigger |
|-----------|------|---------|
| UNAUTHORIZED | 401 | Any authenticated BFF route with no logged-in session, or after a failed refresh (`withRefresh`) |
| VALIDATION_ERROR | 400 | Comment body empty/over 2,000 characters after trim, `parent_id` not a uuid, reaction `value` not like/dislike, malformed cursor/limit |
| COMMENT_ACCESS_DENIED | 403 | `DELETE /api/comments/[id]` by someone other than the author |
| VIDEO_NOT_FOUND | 404 | Reaction, comment list or comment post on an unknown video or a draft the caller cannot read |
| COMMENT_NOT_FOUND | 404 | Reply to an unknown/deleted parent, replies of an unknown comment, delete of an already deleted comment, reaction on a deleted placeholder |
| CHANNEL_NOT_FOUND | 404 | Subscribe/unsubscribe to an unknown nickname |
| VIDEO_NOT_READY | 409 | Reaction or comment on a video whose `processing_status` is not `ready` |
| SELF_SUBSCRIPTION_NOT_ALLOWED | 409 | Subscribe to one's own channel (unreachable from the UI — button hidden) |
| — (throttler body, no domain `error`) | 429 | `POST /api/videos/[id]/comments` above the per-user comment rate limit — mapped by HTTP status |

### UI Contracts

#### Screen: Página de visualização do vídeo — interações sociais

**Route:** `/watch/[publicId]` *(per phase-05-video-watch-frontend/TD-01)*
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=152-2219 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:152:2219`)
**Purpose:** "Interface completa de comentários, likes e inscrições"

**Auth requirement:** Mixed — specify manually per screen Observations hint. _(The page and its reads stay Anonymous; every social write requires a session, anonymous clicks go to `/login?next=` per phase-06-social-interactions-frontend/TD-03; "Delete" is Author-only and Subscribe is hidden for the Owner. Source: §Authorization Matrix.)_

**Rendering strategy:** existing async Server Component page (phase-05-video-watch-frontend/TD-02); the first page of comments is fetched server-side inside a `<Suspense>` boundary with a skeleton fallback; reactions, Subscribe, comment form, comment list ("Show more", "N replies", Delete) are Client Components seeded from server props *(source: phase-06-social-interactions-frontend/TD-02; mutation display per phase-06-social-interactions-frontend/TD-01)*.

**Reused DS components:**
- new — Subscriber count "9.88K subscribers" (152:2454) — Texto Inter/Body/MD `muted-foreground` dentro de "author info column" (152:2448). Agora recebe `VideoDetail.channel.subscriber_count` via props (formatar com `formatCompactCount` de `lib/format.ts` + " subscribers"). Não faz I/O próprio; o valor exibido é atualizado pelo toggle do Subscribe (TD-01). Hospedado em `components/video/video-info.tsx`
- `components/ui/button.tsx` — Button "Subscribe" (156:3972) — Instância de Button (variante filled, `bg-primary`, rounded-full, label "Subscribe"). Alterna inscrever/cancelar inscrição no canal; estado inicial de `is_subscribed` embutido no detalhe do vídeo. Figma só desenha o estado "não inscrito" — o estado "Subscribed" (variante secondary) deve ser derivado do mesmo Button. Wrapper proposto: `components/social/subscribe-button.tsx (new)`. Toggle otimista (TD-01); anônimo → `/login?next=<page>` (TD-03)
- `components/social/reaction-buttons.tsx (new)` — like action (152:2461) — Grupo segmentado (pill) like + dislike, `bg-secondary` + `border`, rounded-l/rounded-r-full. Composite novo que encapsula o estado `my_reaction` (set/clear idempotente) e o `like_count` retornado; reutilizável no vídeo e no comentário (variante de tamanho). Hospedado no "video actions row" (152:2460)
- new — like counter (152:2462) — thumb_up (165:2388) 24px + "1.2K" (152:2468, Inter/Body/LG) + divider (152:2469). Mostra `like_count` (`formatCompactCount`) e realça quando `my_reaction = like`. Figma não desenha estado ativo/pressionado — derivar (ícone preenchido ou cor). Toggle otimista (TD-01); anônimo → login (TD-03)
- new — dislike button (152:2470) — thumb_down (165:2384) 24px, sem contador — coerente com o backend (contagem de dislikes não é pública). Realça quando `my_reaction = dislike`. Toggle otimista (TD-01); anônimo → login (TD-03)
- `components/icons/thumb-up-icon.tsx (new)` — thumb_up icon (165:2388, 165:2380) — Ícone Material "thumb_up" (componente Figma 165:2362); usado em 24px (vídeo) e 16px (comentário)
- `components/icons/thumb-down-icon.tsx (new)` — thumb_down icon (165:2384, 165:2379) — Ícone Material "thumb_down" (componente Figma 165:2350); 24px e 16px
- new — Comments header (2732:2116) — "4,256 Comments" (158:3836, Inter/Heading/H2) + comments sort. Contagem vem de `VideoDetail.comment_count` já carregado pela página; não faz I/O próprio. Formato numérico com separador de milhar (≠ compacto) — ver Observations
- new — comments sort (158:3856) — Rótulo estático "Sort by: Latest", sem interação (decisão do usuário 2026-12-03 — backend só ordena raízes newest-first). Reclassificado de Local-interactive (Fase 05). Filter list (158:3848) + "Sort by: Latest" (158:3847). Nenhuma ordenação alternativa existe no contrato, logo não pode virar Server-connected
- `components/icons/filter-list-icon.tsx (new)` — Filter list icon (158:3848) — Ícone 16px do comments sort
- new — Comment input row (158:3857) — avatar placeholder (158:3858) + Comment input (158:3860) com placeholder "Add a comment...". Form que publica comentário raiz (1–2000 chars, validação local + submit no servidor → Server-connected). Escrita confirmada pelo servidor, sem otimismo (TD-01); 429 por throttle precisa de feedback. Figma não desenha botões Cancel/Comment, contador de caracteres nem estado de foco/erro. Composite proposto: `components/comments/comment-form.tsx (new)`; anônimo → login (TD-03)
- `components/ui/textarea.tsx (new)` — Comment input (158:3860) — Campo com apenas borda inferior (`border-input`), Inter/Body/LG. Texto de comentário é multi-linha (até 2000 chars) → textarea via shadcn, estilizado como underline; `components/ui/input.tsx` existe mas é single-line
- `components/ui/avatar.tsx` — avatar placeholder — input (158:3858) — Placeholder 40px. Representa o usuário logado; reutilizar Avatar com fallback de iniciais (sem imagem de perfil no contrato)
- new — comment (158:3862) — Item de comentário: avatar + author row + texto + comment actions. Lista carregada do servidor (1ª página SSR + "Show more", TD-02). Composite proposto: `components/comments/comment-item.tsx (new)`; a lista que o contém: `components/comments/comment-list.tsx (new)`
- `components/ui/avatar.tsx` — avatar placeholder — comment (158:3863) — see screen: Página de visualização do vídeo — interações sociais (mesmo Avatar 40px de iniciais de 158:3858); a API de comentários retorna nickname/nome do autor, sem imagem
- new — comment author (158:3866) — "@DevStudent99", Inter/Body/MD `foreground`. Formato "@" + nickname do autor
- new — comment date (158:3867) — "2 weeks ago", Inter/Caption `muted-foreground`. Reusar `formatRelativeDate` de `lib/format.ts`
- new — comment text (158:3869) — Inter/Body/MD, quebra de linha livre. Renderizar como texto puro (sem HTML)
- new — comment actions (2732:2115) — Linha flex gap 16px que hospeda thumb up, thumb down e Reply
- `components/social/reaction-buttons.tsx (new)` — thumb up button — comment (158:3871) — thumb_up 16px + contador "245" (158:3876, Inter/Caption). Mesmo contrato do vídeo (set/clear idempotente → `like_count` + `my_reaction`); variante sm do composite de reação. Otimista (TD-01); anônimo → login (TD-03). Sem estado ativo desenhado
- `components/social/reaction-buttons.tsx (new)` — thumb down button — comment (158:3877) — thumb_down 16px, sem contador (dislike count não é público). Otimista (TD-01); anônimo → login (TD-03)
- new — reply button (158:3882) — Botão texto "Reply" (rounded-full, transparente). Apenas abre/fecha um form de resposta inline (reuso do comment form); a publicação é do form. Só deve aparecer em comentários raiz (um nível de resposta). Anônimo → login (TD-03)

**Server-connected components:**
- `Button "Subscribe"` — verbs: Inscrever-se no canal do vídeo; Cancelar inscrição no canal do vídeo | endpoint: `PUT /api/channels/[nickname]/subscription`, `DELETE /api/channels/[nickname]/subscription` (§API Contracts → BFF tier) | reuse: `components/ui/button.tsx`
- `like counter` — verbs: Curtir o vídeo ou remover a curtida | endpoint: `PUT /api/videos/[id]/reaction`, `DELETE /api/videos/[id]/reaction` (§API Contracts → BFF tier) | reuse: new
- `dislike button` — verbs: Descurtir o vídeo ou remover a descurtida | endpoint: `PUT /api/videos/[id]/reaction`, `DELETE /api/videos/[id]/reaction` (§API Contracts → BFF tier) | reuse: new
- `Comment input row` — verbs: Publicar comentário no vídeo; Publicar resposta a um comentário raiz | endpoint: `POST /api/videos/[id]/comments` (§API Contracts → BFF tier) | reuse: new
- `comment` — verbs: Exibir comentários raiz do vídeo, mais recentes primeiro | endpoint: RSC read `GET /videos/{id}/comments` (first page), `GET /api/videos/[id]/comments`, `GET /api/comments/[id]/replies`, `DELETE /api/comments/[id]` (§API Contracts → BFF tier) | reuse: new
- `thumb up button — comment` — verbs: Curtir um comentário ou remover a curtida | endpoint: `PUT /api/comments/[id]/reaction`, `DELETE /api/comments/[id]/reaction` (§API Contracts → BFF tier) | reuse: new
- `thumb down button — comment` — verbs: Descurtir um comentário ou remover a descurtida | endpoint: `PUT /api/comments/[id]/reaction`, `DELETE /api/comments/[id]/reaction` (§API Contracts → BFF tier) | reuse: new

**Behaviors:**

*Rendered states:*
- Loading: the comment list shows a skeleton while its Suspense boundary resolves; the like/dislike group and Subscribe render with server values immediately *(per phase-06-social-interactions-frontend/TD-02)*.
- Empty: no comments → muted "No comments yet" under the form *(per phase-06-social-interactions-frontend/TD-01 revision)*.
- Success: Subscribe (secondary "Subscribed" when `is_subscribed`) next to "{subscriber_count} subscribers" (compact); like/dislike pill with compact `like_count` and the active side filled + `aria-pressed="true"`; header "{N} Comments" as a full number ("1 Comment", "4,256 Comments"); comment form; roots newest first with author "@nickname", relative date, text, like/dislike, Reply, "Delete" for the author; "N replies" toggle under roots with `reply_count > 0`; "Show more comments" while `next_cursor` is set *(per phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-02 revisions)*.
- Not ready (owner's own draft): like/dislike group and comments section not rendered; Subscribe hidden (owner) and subscriber count shown *(per phase-06-social-interactions-frontend/TD-02, phase-06-social-interactions-frontend/TD-03 revisions)*.
- Deleted root with replies: "Comment deleted" in muted text with its replies kept; no actions on the placeholder *(per phase-06-social-interactions-frontend/TD-02 revision)*.
- Anonymous: generic avatar + "Sign in to comment" link instead of the field; reaction/Subscribe/Reply clicks go to `/login?next=/watch/{publicId}` *(per phase-06-social-interactions-frontend/TD-03 and revision)*.
- Error: failed toggle → optimistic state reverts and an inline message shows next to the control; failed comment post → body kept in the form with an inline message; 429 → "You're commenting too fast — try again in a moment." *(per phase-06-social-interactions-frontend/TD-01 and revision)*.

*Interactions:*
- Like/dislike click → optimistic toggle (set, switch side, or clear), then `PUT`/`DELETE` reaction; the `ReactionStateDto` replaces the optimistic values *(per phase-06-social-interactions-frontend/TD-01)*.
- Subscribe click → optimistic `is_subscribed` + `subscriber_count ±1`, then `PUT`/`DELETE` subscription; `SubscriptionStateDto` replaces them *(per phase-06-social-interactions-frontend/TD-01)*.
- Comment field focus → reveals Cancel/Comment; Comment disabled while trimmed body is empty or over 2,000; counter near the limit; submit → `POST` → on 201 the new root is prepended and the header count +1 *(per phase-06-social-interactions-frontend/TD-01 revisions)*.
- Reply click (roots only) → opens the same form inline in reply mode (`parent_id` = root id); on 201 the reply is added under the root, `reply_count` and header count +1.
- "N replies" click → first expand fetches `GET /api/comments/[id]/replies`; collapse hides; "Show more replies" continues with the cursor *(per phase-06-social-interactions-frontend/TD-02 revision)*.
- "Show more comments" click → `GET /api/videos/[id]/comments?cursor=` appends roots *(per phase-06-social-interactions-frontend/TD-02)*.
- "Delete" click → confirm dialog → `DELETE /api/comments/[id]` → on 204 remove the item, or turn a root with replies into the placeholder; header count −1 *(per phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-02 revisions)*.

**Error Catalog → UX mapping:**

| errorCode (from §Error Catalog) | UX treatment |
|---------------------------------|--------------|
| `UNAUTHORIZED` | Session expired mid-page → navigate to `/login?next=/watch/{publicId}` |
| `VALIDATION_ERROR` | Comment form: inline message under the field (client mirror normally prevents it) |
| `VIDEO_NOT_FOUND` | Inline "This video is no longer available" next to the control |
| `COMMENT_NOT_FOUND` | Reply/delete/reaction on a vanished comment → inline message and drop the item from the list |
| `COMMENT_ACCESS_DENIED` | Inline message in the delete dialog (button is normally hidden for non-authors) |
| `CHANNEL_NOT_FOUND` | Inline message next to Subscribe; optimistic state reverts |
| `VIDEO_NOT_READY` | Not reachable (social block hidden while not `ready`); fallback inline message |
| `SELF_SUBSCRIPTION_NOT_ALLOWED` | Not reachable (Subscribe hidden for the owner) |
| 429 (no code) | Inline "You're commenting too fast — try again in a moment." under the comment form |

**Client-side validation mirror:** _(source: `CreateCommentDto` in the project contract source)_

- `body`: required, trimmed length 1–2000 characters
- `parent_id`: set only by the Reply flow (uuid of the root)

**Accessibility notes:**
- Like/dislike and comment reactions are toggle buttons with `aria-pressed` and accessible names ("Like", "Dislike"); counts readable next to them.
- Subscribe announces its state ("Subscribe" / "Subscribed"); "N replies" exposes `aria-expanded`.
- Delete confirm dialog traps focus and returns focus to the trigger on close; the comment field has a visible label or `aria-label` ("Add a comment").
- Initials avatars are decorative (`aria-hidden`); follow DS defaults for focus-visible states.

#### Screen: Área de inscrições (feed dos canais seguidos)

**Route:** `/subscriptions` *(per phase-06-social-interactions-frontend/TD-04)*
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:143:948`) — visual reference (no dedicated frame); channel list from SideNav https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-959
**Purpose:** "Interface completa de comentários, likes e inscrições"

**Auth requirement:** Authenticated _(source: §Authorization Matrix — `/subscriptions` row; anonymous → `/login?next=/subscriptions`)_

**Rendering strategy:** async Server Component page with a page-level session guard; channels list and first feed page fetched server-side; "Show more channels" and the feed "Show more" are Client Components calling the BFF *(source: phase-06-social-interactions-frontend/TD-04)*. The root layout gains a minimal header strip (logo → `/`, "Subscriptions" link for signed-in users) *(per phase-06-social-interactions-frontend/TD-04 revision)*.

**Reused DS components:**
- new — Main content (2724:2139) — Wrapper de layout em coluna (gap 24px, `pb-24`): faixa de canais + grid + indicador de carregamento. Reaproveitado da Home "Catalog Show" como referência visual
- `components/subscriptions/subscribed-channels.tsx (new)` — Subscribed channels list (I152:1588;62:1669) — Padrão extraído da seção "Subscriptions" da SideNav (152:1588), usado como faixa/lista no topo da página. Exibe os canais que o usuário segue (nickname, name), paginação keyset no backend. Figma mostra 6 linhas, sem "mostrar mais" desenhado
- new — Section heading "Subscriptions" (I152:1588;62:1671) — `<h2>` puro-DOM; Inter/Heading/H3 (18px/600/28px). Cor `#0f0f0f` hex, fora de tokens (equivale a `--foreground`)
- new — Channel row (I152:1588;62:1673) — Linha avatar 26px + nome (Inter/Body/LG), h-38px, rounded-8px; vira `<Link>` para `/channels/[nickname]` — rota sem página no frontend (ver Observations). Demais linhas (I152:1588;62:1677, :1681, :1685, :1689, :1693): mesma estrutura
- `components/ui/avatar.tsx` — Avatar (I152:1588;62:1675) — see screen: Página de visualização do vídeo — interações sociais (mesmo Avatar de iniciais). Avatar de iniciais (backend não retorna imagem do canal); Figma usa foto 26×26 (Ellipse). Tamanho 26px não corresponde a um tamanho Figma padrão do Avatar (sm/md/lg/xl/2xl) — ver Observations
- new — Divider (I152:1588;62:1697) — Linha separadora ao fim da lista; `<hr>`/borda simples
- new — TabMenu (143:1150) — **Fora do escopo deste slice** — chips de categoria ("All / Gaming / Music / …") sem suporte no contrato do feed de inscrições (sem filtro por categoria). Mesmo tratamento do TabMenu 156:3978 da Fase 05 (não implementar)
- `components/subscriptions/subscription-feed.tsx (new)` — Subscription feed grid (149:710) — Grid flex-wrap (gap 40px vertical / 24px horizontal, px-24) de VideoCards dos canais seguidos, mais recentes primeiro; carrega páginas seguintes via keyset ("Show more" — TD-02/TD-04). Figma mostra 8 cards (2×4)
- `components/video/video-card.tsx` — VideoCard (149:650) — Variante "default" (vertical, com avatar do canal 40px) do VideoCard Figma (143:2505) — o componente existente implementa só a variante "list" (horizontal); **adicionar variante grid ao mesmo componente**. Navega para `/watch/[publicId]` via `<Link>`; dados (PublicVideoDto) recebidos do grid. Inclui: thumbnail 16px radius (I149:650;143:2507), avatar do canal (I149:650;143:2512), título 2 linhas (I149:650;143:2515), nome do canal (I149:650;143:2518), meta "212K views • 2 hours ago" (I149:650;143:2523)
- `components/video/video-card.tsx` — VideoCard (149:670, 149:711, 149:731, 152:1419, 152:1439, 152:1459, 152:1479) — see screen: Área de inscrições (feed dos canais seguidos) — mesma variante de 149:650
- `components/ui/avatar.tsx` — Channel avatar no VideoCard (I149:650;143:2512) — Avatar 40px (md) de iniciais; PublicVideoDto não traz imagem do canal
- new — Verified badge (I149:650;143:2519) — Ícone check 14px ao lado do nome do canal. Nenhuma capability cobre verificação de canal — não implementar (mesmo tratamento da Fase 05)
- `components/ui/spinner.tsx (new)` — ProgressCircular (149:1185) — Spinner do Figma (indicador Material 3) usado como estado de carregamento do Button "Show more" (`components/ui/button.tsx`) enquanto a próxima página do feed carrega (decisão do usuário 2026-12-03); sem scroll infinito. Nenhum spinner no DS — adicionar via shadcn

**Server-connected components:**
- `Subscribed channels list` — verbs: Exibir lista dos canais em que o usuário está inscrito | endpoint: RSC read `GET /me/subscriptions` (first page), `GET /api/me/subscriptions` (§API Contracts → BFF tier) | reuse: new
- `Subscription feed grid` — verbs: Exibir feed de vídeos dos canais seguidos, mais recentes primeiro; Carregar mais vídeos do feed de inscrições | endpoint: RSC read `GET /me/subscriptions/videos` (first page), `GET /api/me/subscriptions/videos` (§API Contracts → BFF tier) | reuse: new

**Behaviors:**

*Rendered states:*
- Loading: the route awaits both reads on the server; "Show more" buttons show the spinner while the next page loads *(inventory decision 2026-12-03)*.
- Empty: no subscriptions → muted "You're not subscribed to any channel yet" and no feed; subscriptions but no videos → muted "No videos yet" in the feed area *(per phase-06-social-interactions-frontend/TD-01 revision)*.
- Success: "Subscriptions" heading; channel rows (initials avatar + name, link to `/channels/[nickname]`), "Show more channels" while `next_cursor` is set; feed grid of VideoCard grid variant (thumbnail with duration badge, 40 px initials channel avatar, title, channel name, "{views} • {relative date}"), "Show more" while `next_cursor` is set *(per phase-06-social-interactions-frontend/TD-04 revisions)*.
- Not authenticated / expired token: redirect to `/login?next=/subscriptions` *(per phase-06-social-interactions-frontend/TD-04)*.
- Error: a failed "Show more" keeps the loaded items and shows an inline message with the button still available.

*Interactions:*
- "Show more channels" click → `GET /api/me/subscriptions?cursor=` appends rows *(per phase-06-social-interactions-frontend/TD-04 revision)*.
- Feed "Show more" click → `GET /api/me/subscriptions/videos?cursor=` appends cards; spinner while pending *(per phase-06-social-interactions-frontend/TD-04)*.
- Channel row click → `<Link>` to `/channels/[nickname]` (404 until the Phase 04 frontend lands — known gap per phase-06-social-interactions-frontend/TD-04 revision).
- Video card click → `<Link>` to `/watch/{public_id}`.

**Error Catalog → UX mapping:**

| errorCode (from §Error Catalog) | UX treatment |
|---------------------------------|--------------|
| `UNAUTHORIZED` | "Show more" after the session expired → navigate to `/login?next=/subscriptions` |
| `VALIDATION_ERROR` | Malformed cursor (not expected) → inline "Couldn't load more" next to the button |

**Client-side validation mirror:** _None — the screen has no form input._

**Accessibility notes:**
- One page `<h1>` ("Subscriptions"); channel list and feed are lists with link items; "Show more" buttons announce a busy state (`aria-busy`) while loading.
- Initials avatars decorative; duration badge text readable by assistive tech; follow DS defaults for focus-visible.

### Frontend Runtime

#### phase-06-social-interactions-frontend/TD-01 — Update Strategy for Social Mutations in the UI

**Pattern:** the toggles' results are fully determined by the click and the backend's idempotent PUT/DELETE contract, so optimistic updates are safe there, while comment writes carry server-generated fields (id, timestamps, author) and can be throttled (429), so confirming them avoids faking data or flashing rejected comments. Toggles (video reaction, comment reaction, Subscribe) use React 19 `useOptimistic` inside a transition and take the server's values on success; comment post/reply/delete wait for the BFF response, then update the list and the header count (+1/−1) *(per phase-06-social-interactions-frontend/TD-01 revisions)*.

**Setup:**

```tsx
// next-frontend/components/social/use-optimistic-toggle.ts  (SI-06.10)
const [confirmed, setConfirmed] = useState(initial);            // seeded from RSC props
const [shown, setShown] = useOptimistic(confirmed);
const toggle = (next: T, send: () => Promise<Response>) =>
  startTransition(async () => {
    setShown(next);                                             // instant feedback
    const res = await send();                                   // BFF PUT / DELETE
    if (!res.ok) return onError(res);                           // transition ends → reverts
    const server = (await res.json()) as T;                     // ReactionStateDto | SubscriptionStateDto
    startTransition(() => setConfirmed(server));                // server values win
  });
```

**Aplicação:**
- **Adopts the pattern:** `like counter`, `dislike button`, `thumb up button — comment`, `thumb down button — comment` (via `components/social/reaction-buttons.tsx`) and `Button "Subscribe"` (via `components/social/subscribe-button.tsx`) from `## UI Inventory → ### Server-connected Components`.
- **Excludes / boundaries:**
  - `Comment input row` — server-confirmed: the new `CommentDto` is inserted only after the 201; on error the body stays in the form *(per phase-06-social-interactions-frontend/TD-01)*.
  - `comment` (list) — delete is server-confirmed after the confirm dialog; "Show more" / "N replies" are plain fetch-and-append reads.
  - `Subscribed channels list`, `Subscription feed grid` — read-only, no mutations.

**Migração:** _No existing files require refactor — Setup SI is the only application of this pattern in the current phase._

**Verificação:**
- **Unit:** hook test (jsdom) — the shown value flips immediately on toggle; on a 200 it equals the server body (not the optimistic guess); on a non-2xx it reverts to the confirmed value and `onError` fires.
- **Integration:** reaction/subscribe components with MSW — rapid double click ends in the server's final state; comment form inserts the item only after the 201 and keeps the body on 429.
- **E2E:** watch-page spec — like toggles instantly and survives reload; posting a comment shows it at the top with the header count +1.
- **Regression guards:** existing watch-page tests (player, description, Download) keep passing.

### UI ↔ API Traceability Matrix

| Verb | Component | Screen | Endpoint (from API Contracts) | TD ref |
|------|-----------|--------|-------------------------------|--------|
| Inscrever-se no canal do vídeo | Button "Subscribe" | /watch/[publicId] | PUT /api/channels/[nickname]/subscription → forwards-to PUT /channels/{nickname}/subscription | phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-03, phase-06-social-interactions-frontend/TD-05 |
| Cancelar inscrição no canal do vídeo | Button "Subscribe" | /watch/[publicId] | DELETE /api/channels/[nickname]/subscription → forwards-to DELETE /channels/{nickname}/subscription | phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-05 |
| Curtir o vídeo ou remover a curtida | like counter | /watch/[publicId] | PUT/DELETE /api/videos/[id]/reaction → forwards-to PUT/DELETE /videos/{id}/reaction | phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-05 |
| Descurtir o vídeo ou remover a descurtida | dislike button | /watch/[publicId] | PUT/DELETE /api/videos/[id]/reaction → forwards-to PUT/DELETE /videos/{id}/reaction | phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-05 |
| Publicar comentário no vídeo | Comment input row | /watch/[publicId] | POST /api/videos/[id]/comments → forwards-to POST /videos/{id}/comments | phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-03, phase-06-social-interactions-frontend/TD-05 |
| Publicar resposta a um comentário raiz | Comment input row (reply mode) | /watch/[publicId] | POST /api/videos/[id]/comments → forwards-to POST /videos/{id}/comments | phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-02, phase-06-social-interactions-frontend/TD-05 |
| Exibir comentários raiz do vídeo, mais recentes primeiro | comment | /watch/[publicId] | RSC read → `GET /videos/{id}/comments`; GET /api/videos/[id]/comments → forwards-to GET /videos/{id}/comments; GET /api/comments/[id]/replies → forwards-to GET /comments/{id}/replies; DELETE /api/comments/[id] → forwards-to DELETE /comments/{id} | phase-06-social-interactions-frontend/TD-02, phase-06-social-interactions-frontend/TD-05 |
| Curtir um comentário ou remover a curtida | thumb up button — comment | /watch/[publicId] | PUT/DELETE /api/comments/[id]/reaction → forwards-to PUT/DELETE /comments/{id}/reaction | phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-05 |
| Descurtir um comentário ou remover a descurtida | thumb down button — comment | /watch/[publicId] | PUT/DELETE /api/comments/[id]/reaction → forwards-to PUT/DELETE /comments/{id}/reaction | phase-06-social-interactions-frontend/TD-01, phase-06-social-interactions-frontend/TD-05 |
| Exibir lista dos canais em que o usuário está inscrito | Subscribed channels list | /subscriptions | RSC read → `GET /me/subscriptions`; GET /api/me/subscriptions → forwards-to GET /me/subscriptions | phase-06-social-interactions-frontend/TD-04, phase-06-social-interactions-frontend/TD-05 |
| Exibir feed de vídeos dos canais seguidos, mais recentes primeiro | Subscription feed grid | /subscriptions | RSC read → `GET /me/subscriptions/videos` | phase-06-social-interactions-frontend/TD-04 |
| Carregar mais vídeos do feed de inscrições | Subscription feed grid | /subscriptions | GET /api/me/subscriptions/videos → forwards-to GET /me/subscriptions/videos | phase-06-social-interactions-frontend/TD-04, phase-06-social-interactions-frontend/TD-05 |

_Capabilities marked in `## Non-UI / Deferred Capabilities` are excluded from this matrix (channel-page Subscribe + subscriber count — deferred to a Phase 04 frontend slice)._

---

## Dependency Map

SI-06.0.1 (root) — shadcn `alert-dialog` + `textarea`
└── SI-06.0.2 — depends on SI-06.0.1 (tests the installed primitives)
SI-06.0.3 (root, independent) — `spinner`
SI-06.0.4 (root, independent) — thumb/filter icons
└── SI-06.0.5 — depends on SI-06.0.3, SI-06.0.4 (reaction-buttons uses the icons; feed/channels "Show more" uses the spinner)
SI-06.1 (root) — OpenAPI sync + social aliases
└── SI-06.2 — depends on SI-06.1 (MSW bodies typed by the aliases)
    ├── SI-06.4 — depends on SI-06.1, SI-06.2, SI-06.3 (video reaction route)
    ├── SI-06.5 — depends on SI-06.1, SI-06.2, SI-06.3 (comments routes)
    ├── SI-06.6 — depends on SI-06.1, SI-06.2, SI-06.3 (comment reaction route)
    ├── SI-06.7 — depends on SI-06.1, SI-06.2, SI-06.3 (subscription route)
    └── SI-06.8 — depends on SI-06.1, SI-06.2, SI-06.3 (me/subscriptions routes)
SI-06.3 (root, independent) — `forwardAuthed` helper
SI-06.9 (root, independent) — login `?next=`
SI-06.10 (root) — optimistic toggle hook (Setup)
└── SI-06.11 — depends on SI-06.10 (Verification)
SI-06.12 (root, independent) — count formatters
SI-06.13.0 — depends on SI-06.0.1, SI-06.0.2, SI-06.0.4, SI-06.0.5 (audit reads the bootstrap files)
└── SI-06.13a — depends on SI-06.13.0 + SI-06.0.1, SI-06.0.2, SI-06.0.4, SI-06.0.5 (applies drift decisions, renders shell)
    ├── SI-06.13b — depends on SI-06.13a, SI-06.1, SI-06.4, SI-06.7, SI-06.9, SI-06.10, SI-06.12 (reactions + Subscribe wiring)
    └── SI-06.13c — depends on SI-06.13a, SI-06.1, SI-06.5, SI-06.6, SI-06.9, SI-06.10, SI-06.12 (comments section wiring)
SI-06.14.0 — depends on SI-06.0.3, SI-06.0.5 (audit reads the bootstrap files)
└── SI-06.14a — depends on SI-06.14.0 + SI-06.0.3, SI-06.0.5 (VideoCard grid variant, page shell, header strip)
    └── SI-06.14b — depends on SI-06.14a, SI-06.1, SI-06.8, SI-06.9 (guard, RSC reads, "Show more" wiring)

---

## Deliverables

- [ ] SI-06.0.1 — Infra: install batch shadcn primitives
- [ ] SI-06.0.2 — Tests shadcn batch (alert-dialog, textarea)
- [ ] SI-06.0.3 — Custom-ui: spinner.tsx
- [ ] SI-06.0.4 — Custom-business simple group: filter-list-icon + thumb-down-icon + thumb-up-icon
- [ ] SI-06.0.5 — Custom-business simple group: reaction-buttons + subscribed-channels + subscription-feed
- [ ] SI-06.1 — Sync do contrato OpenAPI e aliases sociais em `lib/api/contracts.ts`
- [ ] SI-06.2 — Handlers MSW sociais (`mocks/handlers/`)
- [ ] SI-06.3 — Helper de encaminhamento autenticado da BFF (`lib/api/forward-authed.ts`)
- [ ] SI-06.4 — BFF Route Handler: PUT/DELETE /api/videos/[id]/reaction
- [ ] SI-06.5 — BFF Route Handlers: comentários (listar, publicar, respostas, excluir)
- [ ] SI-06.6 — BFF Route Handler: PUT/DELETE /api/comments/[id]/reaction
- [ ] SI-06.7 — BFF Route Handler: PUT/DELETE /api/channels/[nickname]/subscription
- [ ] SI-06.8 — BFF Route Handlers: GET /api/me/subscriptions e /api/me/subscriptions/videos
- [ ] SI-06.9 — Retorno pós-login via `?next=` (relativo apenas)
- [ ] SI-06.10 — Update Strategy for Social Mutations in the UI (Setup)
- [ ] SI-06.11 — Update Strategy for Social Mutations in the UI (Verification)
- [ ] SI-06.12 — Formatadores de contagem social (`lib/format.ts`)
- [ ] SI-06.13.0 — Drift audit: Página de visualização do vídeo — interações sociais
- [ ] SI-06.13a — Tela de Página de visualização do vídeo — interações sociais (visual shell)
- [ ] SI-06.13b — Tela de Página de visualização do vídeo — interações sociais (lógica & wiring)
- [ ] SI-06.13c — Tela de Página de visualização do vídeo — seção de comentários
- [ ] SI-06.14.0 — Drift audit: Área de inscrições (feed dos canais seguidos)
- [ ] SI-06.14a — Tela de Área de inscrições (feed dos canais seguidos) (visual shell)
- [ ] SI-06.14b — Tela de Área de inscrições (feed dos canais seguidos) (lógica & wiring)

**Per-screen deliverables:**

- [ ] Screen Página de visualização do vídeo — interações sociais (/watch/[publicId]) is routable
- [ ] Screen Página de visualização do vídeo — interações sociais (/watch/[publicId]) renders loading (comments skeleton), success, empty, anonymous, not-ready and error states
- [ ] Screen Página de visualização do vídeo — interações sociais (/watch/[publicId]) passes component tests (per testing-guide-next-frontend layers)
- [ ] Screen Área de inscrições (feed dos canais seguidos) (/subscriptions) is routable
- [ ] Screen Área de inscrições (feed dos canais seguidos) (/subscriptions) renders loading ("Show more" spinner), success, empty, redirect and error states
- [ ] Screen Área de inscrições (feed dos canais seguidos) (/subscriptions) passes component tests (per testing-guide-next-frontend layers)

**Full test suites:**

- [ ] Frontend tests pass (`cd next-frontend && docker compose exec next-frontend npm test`)
- [ ] E2E tests pass (`cd next-frontend && npx playwright test` on the host, dev server running in the container with `MSW_ENABLED=true`)
- [ ] Type/compilation checks pass (`cd next-frontend && docker compose exec next-frontend npx tsc --noEmit`)
- [ ] Lint passes (`cd next-frontend && docker compose exec next-frontend npm run lint`)
