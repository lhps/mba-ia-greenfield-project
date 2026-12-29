---
kind: phase
name: phase-07-home-search-frontend
test_specs_aware: true
sources_mtime:
  docs/phases/phase-07-home-search-frontend/context.md: "2026-12-29T00:38:10-03:00"
  docs/decisions/technical-decisions-phase-07-home-search-frontend.md: "2026-12-29T00:30:52-03:00"
  docs/decisions/technical-decisions-next-frontend-msw-foundation.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-next-frontend-openapi-typing.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-next-frontend-config-base.md: "2026-10-21T16:43:34-03:00"
  docs/decisions/technical-decisions-openapi-docs-nestjs.md: "2026-10-21T16:43:34-03:00"
  docs/inventories/screen-inventory-phase-07-home-search-frontend.md: "2026-12-29T00:06:42-03:00"
---

# Phase 07 — Página Inicial, Busca e Finalização (frontend slice)

## Objective

Deliver the `next-frontend` side of Phase 07: the header/navbar shell (logo, search bar, login button/avatar and navigation), the home page with the video grid (thumbnail, title, channel, views and publish time) and its category filter, the search results page (search by title and channel), infinite scroll on those listings, and a responsive layout for mobile devices, consuming the contracts delivered by the sibling slice `phase-07-home-search`.

---

## Step Implementations

### SI-07.0.1 — Infra: install batch shadcn primitives

**Description:** Instalar via CLI o primitive shadcn `sheet` — container do drawer da SideNav abaixo de `lg` e do Account panel (per `phase-07-home-search-frontend/TD-03`).

**Technical actions:**

1. Rodar `npx shadcn@latest add sheet` dentro do container — gera `components/ui/sheet.tsx`; corrigir o import `cn` gerado para `@/lib/utils` e trocar o ícone externo do botão de fechar por `components/icons/close-icon.tsx` (criado em SI-07.0.3) ou por um slot sem ícone até lá (regra next-frontend-ui: sem biblioteca de ícones).
2. Reconciliar as classes base com os tokens do projeto (`bg-background`, `border-border`, overlay com token de opacidade existente, `rounded-[var(--radius-*)]`) e commitar o arquivo gerado.

**Tests:** _(empty — Infra)_

**Dependencies:** none

**Acceptance criteria:**

- `components/ui/sheet.tsx` existe e segue o padrão de `components/ui/alert-dialog.tsx` (`data-slot`, sem `forwardRef`, Radix via `radix-ui`).
- `package.json` não ganha biblioteca de ícones externa nem nova dependência Radix além de `radix-ui`.
- `npx tsc --noEmit` e `npm run lint` passam com o arquivo gerado.

---

### SI-07.0.2 — Tests shadcn batch (sheet)

**Description:** Unit test para o primitive instalado em SI-07.0.1 — abertura/fechamento, foco preso, Escape, data-slot.

**Technical actions:**

1. Criar `components/ui/__tests__/sheet.test.tsx` (docblock `// @vitest-environment jsdom`), no mesmo formato de `components/ui/__tests__/alert-dialog.test.tsx`.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `sheet.tsx` | Unit per testing-guide-next-frontend § "UI Primitives" — abre pelo gatilho, foco preso no painel e devolvido ao gatilho, Escape e overlay fecham, `side` aplica `data-side`, data-slot | `components/ui/__tests__/sheet.test.tsx` |

**Dependencies:** SI-07.0.1

**Acceptance criteria:**

- O Sheet aberto prende o foco no painel e o devolve ao gatilho ao fechar.
- Escape e clique no overlay fecham o Sheet.
- Os testes passam com `npm test` no container.

---

### SI-07.0.3 — Custom-business simple group: close-icon + home-icon + menu-icon + search-icon + sign-out-icon + subscriptions-icon

**Description:** Criar os ícones SVG do shell a partir dos assets do Figma (TopNav 150:1267, SideNav 150:959), seguindo a regra de ícones do projeto (sem biblioteca externa).

**Technical actions:**

1. Criar `components/icons/close-icon.tsx` e `components/icons/home-icon.tsx` a partir dos assets Figma do botão de fechar do Account panel e do item "Home" da SideNav.
2. Criar `components/icons/menu-icon.tsx` e `components/icons/search-icon.tsx` a partir dos assets Figma do botão de menu e do campo de busca da TopNav.
3. Criar `components/icons/sign-out-icon.tsx` e `components/icons/subscriptions-icon.tsx` a partir dos assets Figma do item "Sign Out" do Account panel e do item "Subscriptions" da SideNav — cada ícone tipado como `React.ComponentProps<"svg">`, `currentColor`, `viewBox` do SVG, sem `width`/`height`, `aria-hidden="true"` (mesmo formato de `components/icons/thumb-up-icon.tsx`).

**Tests:** _(empty — icons are not unit-tested per testing-guide-next-frontend § "Icons → None")_

**Dependencies:** none

**Acceptance criteria:**

- Os seis arquivos existem em `components/icons/` exportando `CloseIcon`, `HomeIcon`, `MenuIcon`, `SearchIcon`, `SignOutIcon` e `SubscriptionsIcon`.
- Cada ícone herda a cor do texto (`currentColor`) e é dimensionado por classes `size-*`.

---

### SI-07.0.4 — Custom-business simple group: category-chips + home-feed + search-results + video-grid

**Description:** Criar os composites de apresentação das listagens de Home e Busca; recebem dados e slots por props — o carregamento de páginas, o sentinel e as chamadas à BFF são conectados em SI-07.14b/SI-07.15b.

**Technical actions:**

1. Criar `components/video/video-grid.tsx` per UI Contract (`#### Screen: Página inicial` → Reused DS components) — grid responsivo de `VideoCard variant="grid"` (1 coluna no mobile, 2/3/4 colunas por breakpoint até o layout do Figma 143:948), props `items: PublicVideo[]`, `emptyMessage`, `footer` (slot para sentinel/spinner/"Show more"), estado vazio centralizado.
2. Criar `components/home/category-chips.tsx` per UI Contract — faixa de chips como links (`/` para "All", `/?category={slug}` para os demais), scroll horizontal nativo com fade na borda direita e sem setas, chip ativo com `aria-current="page"`, props `categories` e `activeSlug` *(per phase-07-home-search-frontend/TD-06 and revision)*.
3. Criar `components/home/home-feed.tsx` e `components/search/search-results.tsx` per UI Contract — wrappers de apresentação que compõem `VideoGrid` com a primeira página recebida por props (Search com o heading `<h1>` "Results for “{term}”" *(per phase-07-home-search-frontend/TD-04 revision)*); viram client components com o carregamento das próximas páginas em SI-07.14b/SI-07.15b.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `video-grid.tsx` | Unit per testing-guide-next-frontend § "Client Components" — um card por item com link para `/watch/{id}`, mensagem vazia sem itens, slot `footer` renderizado | `components/video/__tests__/video-grid.test.tsx` |
| `category-chips.tsx` | Unit per testing-guide-next-frontend § "Client Components" — "All" aponta para `/`, cada categoria para `/?category={slug}`, `aria-current` só no chip ativo ("All" ativo sem `activeSlug`) | `components/home/__tests__/category-chips.test.tsx` |

Os wrappers `home-feed.tsx` e `search-results.tsx` ganham seus testes junto com a lógica, em SI-07.14b e SI-07.15b.

**Dependencies:** none

**Acceptance criteria:**

- `VideoGrid` mostra a mensagem vazia recebida quando não há itens e um `VideoCard` de grade por vídeo quando há.
- `CategoryChips` marca com `aria-current="page"` apenas o chip da categoria ativa, e "All" quando nenhuma está ativa.
- A faixa de chips rola horizontalmente sem setas e sem estourar a largura da página em telas estreitas.
- `SearchResults` mostra o termo pesquisado no heading da página.

---

### SI-07.0.5 — Custom-business simple group: account-panel + side-nav + top-nav

**Description:** Criar os composites de apresentação do shell (TopNav, SideNav, Account panel); recebem estado e callbacks por props — sessão, busca, dados da BFF e Sign Out são conectados em SI-07.11b.

**Technical actions:**

1. Criar `components/layout/top-nav.tsx` per UI Contract (`#### Screen: Shell de navegação` → Reused DS components) — botão de menu (`IconButton` + `MenuIcon`), `BrandLogo` com link para `/`, formulário de busca (`Input` + `SearchIcon`; abaixo de `md` só o ícone, que expande o campo), à direita avatar de iniciais (`Avatar`) ou botão "Sign in"; props `isLoggedIn`, `avatarInitials`, `defaultQuery`, `onMenuClick`, `onAvatarClick`, `onSearch`. Ocultos e não renderizados: busca por voz, microfone, "+" *(per phase-07-home-search-frontend/TD-03)*.
2. Criar `components/layout/side-nav.tsx` per UI Contract — itens Home e Subscriptions (ícones + rótulos; Subscriptions só para sessão logada), variantes `expanded` e `rail` (ícones + rótulos curtos) a partir de `lg`, slot para o bloco de inscrições, item ativo com `bg-accent` + `aria-current="page"`; o conteúdo é reutilizado dentro do `Sheet` (com o logo no topo) abaixo de `lg` *(per phase-07-home-search-frontend/TD-03 and revision)*.
3. Criar `components/layout/account-panel.tsx` per UI Contract — conteúdo do Account panel dentro de `Sheet` lateral: avatar, nome do canal e @nickname, botão de fechar (`CloseIcon`), item "Sign Out" (`SignOutIcon`); estados `loading` (skeleton), `error` (texto curto, Sign Out disponível) e `ready`; props `open`, `onOpenChange`, `channel`, `status`, `onSignOut`, `signingOut`. Ocultos: "Your videos", "Liked videos", "Edit Channel", heading "You".

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `top-nav.tsx` | Unit per testing-guide-next-frontend § "Client Components" — botão "Sign in" sem sessão, avatar com iniciais com sessão, submit chama `onSearch`, menu chama `onMenuClick` | `components/layout/__tests__/top-nav.test.tsx` |
| `side-nav.tsx` | Unit per testing-guide-next-frontend § "Client Components" — item ativo com `aria-current`, Subscriptions oculto sem sessão, variante rail | `components/layout/__tests__/side-nav.test.tsx` |
| `account-panel.tsx` | Unit per testing-guide-next-frontend § "Client Components" — nome e @nickname em `ready`, skeleton em `loading`, texto de erro com Sign Out em `error`, `onSignOut` no clique | `components/layout/__tests__/account-panel.test.tsx` |

**Dependencies:** SI-07.0.1 (Sheet), SI-07.0.3 (ícones)

**Acceptance criteria:**

- `TopNav` mostra o botão "Sign in" sem sessão e o avatar de iniciais com sessão.
- `SideNav` marca o item da rota atual com `aria-current="page"` e não mostra Subscriptions para visitante anônimo.
- `AccountPanel` mostra nome e @nickname do canal e mantém Sign Out disponível no estado de erro.
- Nenhum dos itens ocultos pelo inventário (microfone, "+", "Your videos", "Liked videos", "Edit Channel", "You") aparece na tela.

---

### SI-07.9 — BFF Route Handler: GET /api/channels/me

**Route:** GET /api/channels/me
**Authorization:** Authenticated

**Description:** Dados do canal do usuário para o Account panel, buscados no cliente após a hidratação (per `### API Contracts` → BFF tier → `#### GET /api/channels/me`).

**Technical actions:**

1. Criar `app/api/channels/me/route.ts` — `GET` via `forwardAuthed` (bearer da sessão + refresh no 401 + replay único), chamando `upstream.GET("/channels/me")` e devolvendo `ChannelProfileDto` pass-through (alias `ChannelProfile` já existente em `lib/api/contracts.ts`) *(per phase-07-home-search-frontend/TD-02, phase-06-social-interactions-frontend/TD-05)*.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `app/api/channels/me/route.ts` | Integration (Vitest + MSW) — 200 com sessão, 401 local sem sessão (upstream não chamado), 401 após refresh falho, replay após refresh bem-sucedido | `app/api/channels/me/__tests__/route.integration.test.ts` |

**Dependencies:** none

**Acceptance criteria:**

- `GET /api/channels/me` com sessão válida retorna `200` com `name` e `nickname` do canal do usuário.
- `GET /api/channels/me` sem sessão retorna `401` com `error: "UNAUTHORIZED"` sem chamar o upstream.
- Com access token expirado e refresh válido, a rota renova o token e retorna `200`.
- Com refresh inválido, a rota retorna `401`.

---

### SI-07.10 — BFF Route Handlers: GET /api/videos e GET /api/videos/search

**Route:** GET /api/videos; GET /api/videos/search
**Authorization:** Anonymous

**Description:** Próximas páginas do grid da Home e dos resultados de busca, encaminhando o endereço do visitante para que o throttle da busca seja por visitante (per `### API Contracts` → BFF tier → `#### GET /api/videos`, `#### GET /api/videos/search`).

**Technical actions:**

1. Adicionar em `lib/api/contracts.ts` o alias `CategoryList` (pass-through de `GET /categories`) e `Category = CategoryList[number]`, e apontar `PublicVideoPage` para o tipo de `GET /videos` (mesmo `PublicVideoPageDto`) — tipos de `lib/api/types.gen.ts`, já sincronizado com `nestjs-project/openapi.json` *(per next-frontend-openapi-typing TDs)*.
2. Adicionar handlers MSW em `mocks/handlers/videos.ts` para `GET /videos` (filtro `category`, `CATEGORY_NOT_FOUND` 404 para slug desconhecido, cursor) e `GET /videos/search` (`q` 2–100 após trim → 400 `VALIDATION_ERROR`, cursor), registrados **antes** de `GET /videos/:id` para que `/videos/search` não caia no padrão `:id`; e handler `GET /categories` em `mocks/handlers/` com o seed de categorias; factories em `mocks/factories/videos.ts`.
3. Criar `app/api/videos/route.ts` — `GET` público: encaminha `cursor`/`limit` via `paginationQuery` e `category` quando presente, com `clientForwardingHeaders(request)` (User-Agent + `X-Forwarded-For` do hop confiável); devolve status e corpo do upstream sem reshape (sucesso e envelope de erro) *(per phase-07-home-search-frontend/TD-05, phase-05-video-watch/TD-01 revision)*.
4. Criar `app/api/videos/search/route.ts` — `GET` público: encaminha `q`, `cursor`, `limit` e `category` com `clientForwardingHeaders(request)`; devolve status e corpo do upstream sem reshape, incluindo o 429 do throttle de busca *(per phase-07-home-search-frontend/TD-05, phase-07-home-search/TD-07)*.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `app/api/videos/route.ts` | Integration (Vitest + MSW) — 200 com `category` e `cursor` encaminhados, 404 `CATEGORY_NOT_FOUND` pass-through, 400 pass-through, `X-Forwarded-For` enviado só com hop confiável | `app/api/videos/__tests__/route.integration.test.ts` |
| `app/api/videos/search/route.ts` | Integration (Vitest + MSW) — 200 com `q` e `cursor`, 400 `VALIDATION_ERROR` pass-through, 429 pass-through, `X-Forwarded-For` do visitante encaminhado | `app/api/videos/search/__tests__/route.integration.test.ts` |

**Dependencies:** none

**Acceptance criteria:**

- `GET /api/videos?limit=24&cursor=...` retorna `200` com `{ items, next_cursor }` do upstream.
- `GET /api/videos?category=desconhecida` retorna `404` com `error: "CATEGORY_NOT_FOUND"`.
- `GET /api/videos/search?q=ab&limit=24` retorna `200` com `{ items, next_cursor }`; `q` com 1 caractere retorna `400` com `error: "VALIDATION_ERROR"`.
- Quando o upstream limita a busca, `GET /api/videos/search` retorna `429` com o corpo do upstream.
- Com `TRUSTED_PROXY_HOPS=1`, as duas rotas enviam ao upstream o endereço do visitante em `X-Forwarded-For`; com `0`, não enviam o header.

---

### SI-07.11.0 — Drift audit: Shell de navegação (TopNav, SideNav, painel da conta)

**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-1267
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Shell de navegação (TopNav, SideNav, painel da conta)`

**Technical actions:**

1. **Drift audit** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-1267 (SideNav reference: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-959)
   - Reused DS components: [`components/layout/top-nav.tsx`, `components/ui/icon-button.tsx`, `components/icons/menu-icon.tsx`, `components/auth/brand-logo.tsx`, `components/ui/input.tsx`, `components/icons/search-icon.tsx`, `components/ui/avatar.tsx`, `components/layout/side-nav.tsx`, `components/icons/home-icon.tsx`, `components/icons/subscriptions-icon.tsx`, `components/subscriptions/subscribed-channels.tsx`, `components/ui/sheet.tsx`, `components/layout/account-panel.tsx`, `components/icons/close-icon.tsx`, `components/icons/sign-out-icon.tsx`]
   - Server-connected component names (no endpoints/auth/errors): [Search field, Account avatar, Subscribed channels list (SideNav), Account panel / Aside, Menu item "Sign Out"]
   - Target paths (read-only context for audit; no writes here): `app/layout.tsx`, `app/(main)/layout.tsx`, `app/watch/layout.tsx`, `components/layout/*.tsx`, `components/subscriptions/subscribed-channels.tsx`

   For each component in the Reused DS list, perform value-level diff against the file on disk and classify per the 4-value status enum (`alinhado` / `drift menor` / `drift relevante` / `componente ausente`) — the fixed "Channels" heading and the full-size empty state of `components/subscriptions/subscribed-channels.tsx` are expected `drift relevante` (configurable title "Subscriptions" + compact empty state, per phase-07-home-search-frontend/TD-02 revision). Compose Decision per default policy (see `.claude/skills/plan-build/references/frontend-drift-report-schema.md` § Default decisions per status). Read prior sections of `frontend-drift-report.md` to build `prior_decisions`; populate `Prior` column with CONFLICT detection. Write a `## Screen: app-shell — audited at SI-07.11.0 ({YYYY-MM-DD})` section to `frontend-drift-report.md`. **No code edits — verifiable via `git diff` at SI end.**

**Dependencies:** SI-07.0.1, SI-07.0.3, SI-07.0.5

**Tests:** _(empty — audit-only; the report is the deliverable)_

**Acceptance criteria:**

- `frontend-drift-report.md` tem a seção `## Screen: app-shell` datada da execução atual.
- Cada componente da lista Reused DS tem exatamente uma linha, com Decision preenchida conforme o status.
- Toda decisão `exception` traz uma justificativa de uma linha.
- `git diff --name-only HEAD -- next-frontend` fica vazio ao fim do SI.

---

### SI-07.11a — Tela de Shell de navegação (TopNav, SideNav, painel da conta) (visual shell)

**Route:** layout compartilhado de `/`, `/search`, `/subscriptions`; TopNav também em `/watch/[publicId]`
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-1267
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Shell de navegação (TopNav, SideNav, painel da conta)`
**Drift Report:** see `frontend-drift-report.md` → `## Screen: app-shell`

**Technical actions:**

1. **Apply drift decisions** — read the Drift Report section for this screen. For each row, parse the Decision column and apply per the verb body (`auto-Edit` → Edit on the named DS file — e.g., add a `title` prop (default "Channels") and a `compact` empty state to `components/subscriptions/subscribed-channels.tsx` without changing `/subscriptions` *(per phase-07-home-search-frontend/TD-02 revision)*; `create` → create the file; `exception`/`skip` → no-op; `CONFLICT: ...;` → strip the prefix and apply the verb).

2. **Visual shell generation** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-1267 (SideNav: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-959)
   - Reused DS components: [`components/layout/top-nav.tsx`, `components/ui/icon-button.tsx`, `components/icons/menu-icon.tsx`, `components/auth/brand-logo.tsx`, `components/ui/input.tsx`, `components/icons/search-icon.tsx`, `components/ui/avatar.tsx`, `components/layout/side-nav.tsx`, `components/icons/home-icon.tsx`, `components/icons/subscriptions-icon.tsx`, `components/subscriptions/subscribed-channels.tsx`, `components/ui/sheet.tsx`, `components/layout/account-panel.tsx`, `components/icons/close-icon.tsx`, `components/icons/sign-out-icon.tsx`] _(now reflecting any DS edits from action 1)_
   - Server-connected component names (no endpoints/auth/errors): [Search field, Account avatar, Subscribed channels list (SideNav), Account panel / Aside, Menu item "Sign Out"]
   - Target paths: `app/(main)/layout.tsx` (TopNav + SideNav + área de conteúdo), `app/watch/layout.tsx` (só TopNav, SideNav como drawer), `components/layout/app-shell.tsx` (estado client do menu: rail/drawer e Account panel) *(per phase-07-home-search-frontend/TD-01, TD-03)*

**Dependencies:** SI-07.11.0 + SI-07.0.1, SI-07.0.3, SI-07.0.5

**Tests:** _(empty — shell smoke-gated by build AC; Unit tests live in SI-Xb; E2E in /plan-test-specs spec)_

**Acceptance criteria:**

- `app/(main)/layout.tsx`, `app/watch/layout.tsx` e `components/layout/app-shell.tsx` existem, exportam os componentes esperados e compilam.
- A TopNav e a SideNav expandida seguem as referências 150:1267 e 150:959 dentro da tolerância do conjunto DS.
- `SubscribedChannels` aceita título configurável e estado vazio compacto sem mudar a renderização atual de `/subscriptions`.

---

### SI-07.11b — Tela de Shell de navegação (TopNav, SideNav, painel da conta) (lógica & wiring)

**Test Specs:** see `next-frontend/specs/app-shell.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Shell de navegação (TopNav, SideNav, painel da conta)`

**Technical actions:**

1. **Route composition (route guard application)** — per UI Contract `**Auth requirement:**` (Mixed): o shell não aplica guard (cada página mantém o seu, como `/subscriptions`); compor as rotas em layouts de grupo sob o único root layout: mover `app/page.tsx` → `app/(main)/page.tsx` e `app/subscriptions/` → `app/(main)/subscriptions/`, remover `HeaderStrip` de `app/layout.tsx` e apagar `components/layout/header-strip.tsx` + `components/layout/__tests__/header-strip.test.tsx`, e trocar no `tests/subscriptions.e2e-spec.ts` o ponto de entrada do link do header strip pelo item Subscriptions da SideNav; `(auth)` fica intocado *(per phase-07-home-search-frontend/TD-01)*.
2. **Rendering strategy application** — `app/(main)/layout.tsx` e `app/watch/layout.tsx` são Server Components que leem a sessão e passam a `AppShell` (client) `isLoggedIn` e as iniciais do avatar derivadas de `session.channelSlug` (sem requisição extra; helper em `lib/initials.ts` que trata `-`/`_` do slug como separadores) *(per phase-07-home-search-frontend/TD-02 revision)*; `AppShell` controla menu (rail ↔ expandida a partir de `lg`; drawer abaixo de `lg` e sempre em `/watch`) e Account panel *(per phase-07-home-search-frontend/TD-03 and revision)*.
3. **Endpoint wiring** — criar `components/layout/side-nav-subscriptions.tsx` (client, só com sessão): após a hidratação busca `GET /api/me/subscriptions?limit=7`, renderiza `SubscribedChannels` com título "Subscriptions", estado vazio compacto e o link "Show all" para `/subscriptions` quando há `next_cursor`; o Account panel busca `GET /api/channels/me` na primeira abertura e mostra `name`/`nickname`; "Sign Out" chama `POST /api/auth/logout` e depois `router.refresh()` para o shell re-renderizar como anônimo (entrega o "Logout" adiado pela phase-02-auth-frontend) *(per phase-07-home-search-frontend/TD-02, phase-02-auth-frontend/TD-02)*.
4. **Error mapping** — per UI Contract `**Error Catalog → UX mapping:**`: 401 em `/api/channels/me` ou `/api/me/subscriptions` → tratar como deslogado (bloco oculto, botão "Sign in" mantido via `router.refresh()`); outras falhas do bloco de inscrições → ocultar o bloco em silêncio; falha do Account panel → texto curto de erro com Sign Out disponível; falha do Sign Out → mensagem curta no painel e botão reabilitado.
5. **Client-side validation mirror** — per UI Contract `**Client-side validation mirror:**`: o formulário de busca faz trim de `q` e só navega para `/search?q={term}` (`router.push`) com 2–100 caracteres; em `/search` o campo vem preenchido com o `q` atual (`useSearchParams`) *(per phase-07-home-search-frontend/TD-04, phase-07-home-search/TD-07)*.

**Dependencies:**

- `SI-07.11a` (visual shell must exist before wiring).
- Backend SIs: `SI-07.9` (`GET /api/channels/me`); `GET /api/me/subscriptions` e `POST /api/auth/logout` já existem (fases 06 e 02).

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `components/layout/app-shell.tsx` | Unit per testing-guide-next-frontend § "Client Components" — menu alterna rail/expandida e abre o drawer abaixo de `lg`, avatar abre o Account panel e busca `/api/channels/me` uma vez, Sign Out chama logout + `router.refresh`, 401 → refresh como anônimo | `components/layout/__tests__/app-shell.test.tsx` |
| `components/layout/side-nav-subscriptions.tsx` | Unit per testing-guide-next-frontend § "Client Components" — skeleton → lista, "Show all" só com `next_cursor`, vazio compacto, erro oculta o bloco | `components/layout/__tests__/side-nav-subscriptions.test.tsx` |
| `components/layout/top-nav.tsx` (wiring) | Unit per testing-guide-next-frontend § "Client Components" — submit com termo válido navega para `/search?q=`, termo com < 2 ou > 100 caracteres após trim não navega, campo pré-preenchido com `q` | `components/layout/__tests__/top-nav.wiring.test.tsx` |
| `lib/initials.ts` | Unit per testing-guide-next-frontend § "lib/ utility" — iniciais a partir de slug com `-`/`_` | `lib/__tests__/initials.test.ts` |

E2E for the shell (anonymous vs signed-in header, navigation, sign out) is authored externally by `/plan-test-specs` in the spec file referenced by `**Test Specs:**` above.

**Acceptance criteria:**

- Visitante anônimo vê o botão "Sign in" na TopNav e a SideNav sem o item e o bloco de Subscriptions.
- Usuário logado vê o avatar com as iniciais do seu canal e, na SideNav, até 7 canais inscritos com "Show all" para `/subscriptions` quando há mais.
- Abrir o Account panel mostra o nome e o @nickname do canal; "Sign Out" encerra a sessão e o shell volta ao estado anônimo sem recarregar a página.
- Buscar um termo de 2–100 caracteres leva a `/search?q={termo}`; termos fora desse limite não navegam.
- Navegar entre `/`, `/search` e `/subscriptions` mantém o shell sem recarregar a página; as páginas de autenticação seguem sem o shell.
- O header strip da Fase 06 não aparece mais em nenhuma rota.

---

### SI-07.12 — Hook compartilhado de listas com cursor e sentinel de scroll infinito

**Description:** Extrair a lógica de cursor/in-flight do `useLoadMore` da Fase 06 para um hook compartilhado e acrescentar o sentinel por `IntersectionObserver` nativo usado pelos grids de Home e Busca (per `phase-07-home-search-frontend/TD-07`).

**Technical actions:**

1. Criar `hooks/use-cursor-list.ts` — estado `items`/`cursor`/`pending`/`failed` e `loadMore()` a partir da lógica de `components/subscriptions/use-load-more.ts`, parametrizado por `endpoint`, parâmetros extras de query (`q`, `category`, `limit`) e um `onUnauthorized` opcional; mantém os itens já carregados em caso de falha e ignora chamadas com requisição em andamento ou sem cursor *(per phase-07-home-search-frontend/TD-07)*.
2. Reescrever `components/subscriptions/use-load-more.ts` como wrapper fino de `useCursorList` com o redirecionamento atual para `/login?next=%2Fsubscriptions` no `UNAUTHORIZED` — comportamento do "Show more" de `/subscriptions` inalterado *(per phase-07-home-search/TD-06 revision)*.
3. Criar `hooks/use-infinite-scroll.ts` — devolve um `ref` de sentinel observado por `IntersectionObserver` nativo (`rootMargin` antecipando o fim da lista) que chama `loadMore` quando visível, só enquanto `hasMore && !pending && !failed`; desconecta o observer no unmount e quando não há mais páginas *(per phase-07-home-search-frontend/TD-07)*.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `hooks/use-cursor-list.ts` | Unit per testing-guide-next-frontend § "Custom hook" (`renderHook`, jsdom, MSW) — anexa a próxima página com cursor e parâmetros extras, ignora chamada em andamento, falha mantém itens e marca `failed`, `UNAUTHORIZED` chama `onUnauthorized` | `hooks/__tests__/use-cursor-list.test.ts` |
| `hooks/use-infinite-scroll.ts` | Unit per testing-guide-next-frontend § "Custom hook" — `IntersectionObserver` stubado: interseção chama `loadMore`, não chama com `pending`/`failed`/sem `hasMore`, desconecta no unmount | `hooks/__tests__/use-infinite-scroll.test.ts` |

Os testes existentes `components/subscriptions/__tests__/subscribed-channels-more.test.tsx` e `subscription-feed-more.test.tsx` devem continuar passando sem alteração.

**Dependencies:** none

**Acceptance criteria:**

- O "Show more" de `/subscriptions` continua anexando a próxima página e redirecionando para o login quando a sessão expira.
- Com o sentinel visível e mais páginas disponíveis, a próxima página é pedida uma única vez por vez.
- Depois de uma falha, o sentinel não dispara novas requisições até o usuário tentar de novo manualmente.
- Sem `next_cursor`, nenhuma requisição adicional é feita.

---

### SI-07.13 — Leituras server-side das listagens com o endereço do visitante

**Description:** Primeiras páginas da Home e da Busca e a lista de categorias lidas pelas páginas RSC direto do upstream, encaminhando o endereço do visitante a partir de `headers()` para que o throttle da busca nunca vire um balde único do site (per `phase-07-home-search-frontend/TD-05`).

**Technical actions:**

1. Em `lib/api/forwarding.ts`, extrair de `clientForwardingHeaders` uma função `forwardingHeadersFrom(headers: Headers)` (User-Agent + `X-Forwarded-For` via `trustedClientAddress` e `env.TRUSTED_PROXY_HOPS`) e fazer `clientForwardingHeaders(request)` delegar a ela, para que RSC (com `await headers()` de `next/headers`) e Route Handlers usem a mesma regra *(per phase-07-home-search-frontend/TD-05, phase-05-video-watch/TD-01 revision)*.
2. Criar `lib/api/listings.ts` (`import "server-only"`) — `getCatalogFirstPage(category?)` chama `GET /videos` com `limit: 24` e `category`, `getSearchFirstPage(q)` chama `GET /videos/search` com `q` e `limit: 24`, `getCategories()` chama `GET /categories`; todas com `cache: "no-store"` e os headers do visitante; retornam um resultado discriminado (`ok` com a página, `category-not-found` no 404 `CATEGORY_NOT_FOUND`, `rate-limited` no 429, `invalid` no 400) e lançam erro nos demais status *(per phase-07-home-search-frontend/TD-05 revision, phase-07-home-search/TD-02)*.

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `lib/api/forwarding.ts` | Unit per testing-guide-next-frontend § "lib/ utility" — `forwardingHeadersFrom` com 0/1 hop confiável, User-Agent copiado, `clientForwardingHeaders` com o mesmo resultado | `lib/api/__tests__/forwarding.test.ts` |
| `lib/api/listings.ts` | Integration (Vitest + MSW) — `limit=24` e `category`/`q` enviados, `X-Forwarded-For` do visitante encaminhado, 404 → `category-not-found`, 429 → `rate-limited`, 400 → `invalid`, 500 lança | `lib/api/__tests__/listings.integration.test.ts` |

**Dependencies:** SI-07.10 (alias `Category`/`CategoryList` e handlers MSW de `/videos`, `/videos/search`, `/categories`)

**Acceptance criteria:**

- A primeira página da Home e a da Busca são pedidas ao upstream com `limit=24` e sem cache.
- Com `TRUSTED_PROXY_HOPS=1`, as leituras server-side enviam ao upstream o endereço do visitante em `X-Forwarded-For`, igual às rotas da BFF.
- Um slug de categoria desconhecido resulta em `category-not-found`, sem lançar erro.
- O 429 da busca resulta em `rate-limited`, sem lançar erro.

---

### SI-07.14.0 — Drift audit: Página inicial (grid + filtro por categoria)

**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Página inicial (grid + filtro por categoria)`

**Technical actions:**

1. **Drift audit** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948
   - Reused DS components: [`components/home/category-chips.tsx`, `components/home/home-feed.tsx`, `components/video/video-grid.tsx`, `components/video/video-card.tsx`, `components/ui/avatar.tsx`, `components/ui/spinner.tsx`]
   - Server-connected component names (no endpoints/auth/errors): [TabMenu, Video grid]
   - Target paths (read-only context for audit; no writes here): `app/(main)/page.tsx` + `components/home/*.tsx` + `components/video/video-grid.tsx` + `components/video/video-card.tsx`

   For each component in the Reused DS list, perform value-level diff against the file on disk and classify per the 4-value status enum (`alinhado` / `drift menor` / `drift relevante` / `componente ausente`) — the duration badge of `VideoCard variant="grid"` stays as an `exception` (kept per OQ-17 clarification / phase-06-social-interactions-frontend/TD-04 revision). Compose Decision per default policy (see `.claude/skills/plan-build/references/frontend-drift-report-schema.md` § Default decisions per status). Read prior sections of `frontend-drift-report.md` to build `prior_decisions`; populate `Prior` column with CONFLICT detection. Write a `## Screen: home — audited at SI-07.14.0 ({YYYY-MM-DD})` section to `frontend-drift-report.md`. **No code edits — verifiable via `git diff` at SI end.**

**Dependencies:** SI-07.0.4

**Tests:** _(empty — audit-only; the report is the deliverable)_

**Acceptance criteria:**

- `frontend-drift-report.md` tem a seção `## Screen: home` datada da execução atual.
- Cada componente da lista Reused DS tem exatamente uma linha, com Decision preenchida conforme o status.
- Toda decisão `exception` traz uma justificativa de uma linha.
- `git diff --name-only HEAD -- next-frontend` fica vazio ao fim do SI.

---

### SI-07.14a — Tela de Página inicial (grid + filtro por categoria) (visual shell)

**Route:** `/` (`/?category={slug}`)
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Página inicial (grid + filtro por categoria)`
**Drift Report:** see `frontend-drift-report.md` → `## Screen: home`

**Technical actions:**

1. **Apply drift decisions** — read the Drift Report section for this screen. For each row, parse the Decision column and apply per the verb body (`auto-Edit` → Edit on the named DS file; `create` → create the file; `exception`/`skip` → no-op; `CONFLICT: ...;` → strip the prefix and apply the verb).

2. **Visual shell generation** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948
   - Reused DS components: [`components/home/category-chips.tsx`, `components/home/home-feed.tsx`, `components/video/video-grid.tsx`, `components/video/video-card.tsx`, `components/ui/avatar.tsx`, `components/ui/spinner.tsx`] _(now reflecting any DS edits from action 1)_
   - Server-connected component names (no endpoints/auth/errors): [TabMenu, Video grid]
   - Target paths: `app/(main)/page.tsx` (substitui o placeholder do create-next-app; o grid fica num `<Suspense>` com o skeleton como fallback — sem `loading.tsx` no grupo, que vazaria para `/subscriptions`), `components/video/video-grid-skeleton.tsx` (modelado em `components/video/suggested-videos-skeleton.tsx`)

**Dependencies:** SI-07.14.0 + SI-07.0.4, SI-07.11a (grupo `(main)` e seu layout)

**Tests:** _(empty — shell smoke-gated by build AC; Unit tests live in SI-Xb; E2E in /plan-test-specs spec)_

**Acceptance criteria:**

- `app/(main)/page.tsx` e `components/video/video-grid-skeleton.tsx` existem, exportam os componentes esperados e compilam.
- A renderização segue a referência 143:948 (faixa de chips acima de um grid de cards) dentro da tolerância do conjunto DS.
- Nenhum resquício do placeholder do create-next-app (logos Next/Vercel) permanece em `/`.

---

### SI-07.14b — Tela de Página inicial (grid + filtro por categoria) (lógica & wiring)

**Test Specs:** see `next-frontend/specs/home.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Página inicial (grid + filtro por categoria)`

**Technical actions:**

1. **Route guard application** — per UI Contract `**Auth requirement:**` (Anonymous): página pública para qualquer visitante, sem guard nem redirecionamento de usuário logado (o catálogo é o mesmo para todos).
2. **Rendering strategy application** — `app/(main)/page.tsx` é um Server Component async: lê `category` de `searchParams` (Promise no Next 16), busca em paralelo `getCategories()` e `getCatalogFirstPage(category)` (SI-07.13); resultado `category-not-found` → `redirect("/")`; renderiza `CategoryChips` com o slug ativo e `HomeFeed` com a primeira página e `key` pela categoria, para a lista reiniciar ao trocar de chip *(per phase-07-home-search-frontend/TD-05, TD-06)*.
3. **Endpoint wiring** — `components/home/home-feed.tsx` vira client component: `useCursorList` com endpoint `/api/videos` e `{ limit: 24, category }`, sentinel de `useInfiniteScroll` no `footer` do `VideoGrid`, `Spinner` abaixo do grid enquanto a próxima página carrega, sentinel e spinner ocultos sem `next_cursor` *(per phase-07-home-search-frontend/TD-07, phase-07-home-search/TD-06)*.
4. **Error mapping** — per UI Contract `**Error Catalog → UX mapping:**`: `CATEGORY_NOT_FOUND` numa próxima página → `router.replace("/")`; `VALIDATION_ERROR` ou outra falha numa próxima página → mantém os itens e mostra `components/subscriptions/load-more-button.tsx` ("Show more") como retry manual; falha da primeira página → mensagem curta centralizada no lugar do grid; catálogo vazio ou categoria sem vídeos → mensagem vazia do `VideoGrid`.

**Dependencies:**

- `SI-07.14a` (visual shell must exist before wiring).
- Backend SIs: `SI-07.10` (`GET /api/videos`), `SI-07.13` (leituras server-side com o endereço do visitante).
- Shared hook: `SI-07.12` (`useCursorList` + `useInfiniteScroll`).

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `components/home/home-feed.tsx` | Unit per testing-guide-next-frontend § "Client Components" (MSW + `IntersectionObserver` stubado) — sentinel visível anexa a próxima página de `/api/videos` com `limit=24`, `category` e `cursor`; spinner enquanto carrega; sem `next_cursor` não há sentinel; falha mostra "Show more" e o clique tenta de novo; 404 `CATEGORY_NOT_FOUND` chama `router.replace("/")` | `components/home/__tests__/home-feed.test.tsx` |

E2E for the page (first page server-rendered, chip navigation, stale slug redirect, infinite scroll) is authored externally by `/plan-test-specs` in the spec file referenced by `**Test Specs:**` above.

**Acceptance criteria:**

- `/` mostra os vídeos públicos mais recentes em grid, com título, canal, visualizações e tempo de publicação, já no HTML do servidor.
- Clicar num chip leva a `/?category={slug}` e mostra só os vídeos dessa categoria; "All" volta para `/`.
- `/?category=slug-inexistente` redireciona para `/`.
- Ao rolar até o fim do grid, a próxima página é anexada automaticamente até não haver mais vídeos.
- Se uma próxima página falhar, os vídeos já exibidos permanecem e o botão "Show more" permite tentar de novo.
- Catálogo vazio ou categoria sem vídeos mostra uma mensagem curta no lugar do grid.

---

### SI-07.15.0 — Drift audit: Resultados de busca

**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=2724-2139
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Resultados de busca`

**Technical actions:**

1. **Drift audit** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=2724-2139 (visual reference: Home main content without the chips)
   - Reused DS components: [`components/search/search-results.tsx`, `components/video/video-grid.tsx`, `components/video/video-card.tsx`, `components/ui/avatar.tsx`, `components/ui/spinner.tsx`]
   - Server-connected component names (no endpoints/auth/errors): [Search results grid]
   - Target paths (read-only context for audit; no writes here): `app/(main)/search/page.tsx` + `components/search/search-results.tsx` + `components/video/video-grid.tsx`

   For each component in the Reused DS list, perform value-level diff against the file on disk and classify per the 4-value status enum (`alinhado` / `drift menor` / `drift relevante` / `componente ausente`). Compose Decision per default policy (see `.claude/skills/plan-build/references/frontend-drift-report-schema.md` § Default decisions per status). Read prior sections of `frontend-drift-report.md` to build `prior_decisions` (the `home` section audits the same grid and card); populate `Prior` column with CONFLICT detection. Write a `## Screen: search — audited at SI-07.15.0 ({YYYY-MM-DD})` section to `frontend-drift-report.md`. **No code edits — verifiable via `git diff` at SI end.**

**Dependencies:** SI-07.0.4

**Tests:** _(empty — audit-only; the report is the deliverable)_

**Acceptance criteria:**

- `frontend-drift-report.md` tem a seção `## Screen: search` datada da execução atual.
- Cada componente da lista Reused DS tem exatamente uma linha, com Decision preenchida conforme o status.
- Toda decisão `exception` traz uma justificativa de uma linha.
- `git diff --name-only HEAD -- next-frontend` fica vazio ao fim do SI.

---

### SI-07.15a — Tela de Resultados de busca (visual shell)

**Route:** `/search?q={term}`
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=2724-2139
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Resultados de busca`
**Drift Report:** see `frontend-drift-report.md` → `## Screen: search`

**Technical actions:**

1. **Apply drift decisions** — read the Drift Report section for this screen. For each row, parse the Decision column and apply per the verb body (`auto-Edit` → Edit on the named DS file; `create` → create the file; `exception`/`skip` → no-op; `CONFLICT: ...;` → strip the prefix and apply the verb).

2. **Visual shell generation** — invoke `figma:figma-implement-design` (narrow handoff per Decisão #31) with:
   - Figma URL: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=2724-2139
   - Reused DS components: [`components/search/search-results.tsx`, `components/video/video-grid.tsx`, `components/video/video-card.tsx`, `components/ui/avatar.tsx`, `components/ui/spinner.tsx`] _(now reflecting any DS edits from action 1)_
   - Server-connected component names (no endpoints/auth/errors): [Search results grid]
   - Target paths: `app/(main)/search/page.tsx` (heading com o termo + grid, sem chips; grid num `<Suspense>` com `components/video/video-grid-skeleton.tsx` como fallback)

**Dependencies:** SI-07.15.0 + SI-07.0.4, SI-07.11a (grupo `(main)`), SI-07.14a (`video-grid-skeleton.tsx`)

**Tests:** _(empty — shell smoke-gated by build AC; Unit tests live in SI-Xb; E2E in /plan-test-specs spec)_

**Acceptance criteria:**

- `app/(main)/search/page.tsx` existe, exporta a página e compila.
- A renderização segue a referência 2724:2139 sem a faixa de chips, com o heading do termo acima do grid.

---

### SI-07.15b — Tela de Resultados de busca (lógica & wiring)

**Test Specs:** see `next-frontend/specs/search.plan.md`
**UI Contract:** see `## Technical Specifications` → `### UI Contracts` → `#### Screen: Resultados de busca`

**Technical actions:**

1. **Route guard application** — per UI Contract `**Auth requirement:**` (Anonymous): página pública para qualquer visitante, sem guard nem redirecionamento de usuário logado.
2. **Rendering strategy application** — `app/(main)/search/page.tsx` é um Server Component async: lê `q` de `searchParams`, faz trim e, com 2–100 caracteres, chama `getSearchFirstPage(q)` (SI-07.13); renderiza `SearchResults` com o termo, a primeira página e `key` pelo termo; `generateMetadata` com o termo no título *(per phase-07-home-search-frontend/TD-04, TD-05)*.
3. **Endpoint wiring** — `components/search/search-results.tsx` vira client component: `useCursorList` com endpoint `/api/videos/search` e `{ q, limit: 24 }`, sentinel de `useInfiniteScroll` no `footer` do `VideoGrid`, `Spinner` enquanto a próxima página carrega, sentinel oculto sem `next_cursor` *(per phase-07-home-search-frontend/TD-07)*.
4. **Error mapping** — per UI Contract `**Error Catalog → UX mapping:**`: `rate-limited` na primeira página → mensagem curta "Too many searches — try again in a moment."; `invalid`/`VALIDATION_ERROR` → mensagem pedindo um termo de 2–100 caracteres; 429 ou outra falha numa próxima página → mantém os resultados e mostra o botão "Show more" (`load-more-button.tsx`) como retry; demais falhas da primeira página → mensagem curta centralizada; zero resultados → mensagem vazia "No results" do `VideoGrid`.
5. **Client-side validation mirror** — per UI Contract `**Client-side validation mirror:**`: `q` ausente ou fora de 2–100 caracteres após trim mostra a mensagem de termo inválido **sem chamar o upstream** *(per phase-07-home-search/TD-07)*.

**Dependencies:**

- `SI-07.15a` (visual shell must exist before wiring).
- Backend SIs: `SI-07.10` (`GET /api/videos/search`), `SI-07.13` (leituras server-side com o endereço do visitante).
- Shared hook: `SI-07.12` (`useCursorList` + `useInfiniteScroll`).
- Shell: `SI-07.11b` (o formulário da TopNav navega para `/search?q=` e pré-preenche o campo).

**Tests:**

| Artifact | Layer | Test file |
|----------|-------|-----------|
| `components/search/search-results.tsx` | Unit per testing-guide-next-frontend § "Client Components" (MSW + `IntersectionObserver` stubado) — heading com o termo, sentinel anexa a próxima página de `/api/videos/search` com `q`, `limit=24` e `cursor`; 429 numa próxima página mantém os itens e mostra "Show more"; retry após falha; mensagem vazia sem resultados | `components/search/__tests__/search-results.test.tsx` |

E2E for the page (search from the TopNav, results heading, invalid term, throttled search, infinite scroll) is authored externally by `/plan-test-specs` in the spec file referenced by `**Test Specs:**` above.

**Acceptance criteria:**

- `/search?q={termo}` mostra o heading "Results for “{termo}”" e os vídeos cujo título ou canal corresponde ao termo, já no HTML do servidor.
- Ao rolar até o fim, a próxima página de resultados é anexada automaticamente até acabar.
- `/search` sem `q`, ou com termo de 1 caractere ou mais de 100 após trim, mostra a mensagem de termo inválido sem consultar a API.
- Uma busca limitada pelo throttle mostra a mensagem "Too many searches — try again in a moment."
- Uma busca sem resultados mostra uma mensagem curta de "No results".

---

### SI-07.16 — Layout responsivo de `/watch/[publicId]` e `/subscriptions`

**Description:** Estender o layout responsivo às páginas existentes que recebem o novo shell — a página de vídeo e a área de inscrições —, mantendo as páginas de autenticação como estão (per `phase-07-home-search-frontend/TD-03` revision; capacidade "Layout responsivo para dispositivos móveis", non-ui).

**Technical actions:**

1. Ajustar `app/watch/[publicId]/page.tsx` e os componentes de layout da página (`components/video/video-info.tsx`, `components/video/suggested-videos.tsx`, `components/comments/comments-section.tsx`) com breakpoints Tailwind padrão: abaixo de `lg` o player ocupa a largura toda e as sugestões descem para baixo da seção de informações/comentários; paddings laterais reduzidos abaixo de `md` *(per phase-07-home-search-frontend/TD-03)*.
2. Ajustar `app/(main)/subscriptions/page.tsx` e `components/subscriptions/subscription-feed.tsx` para usar o `VideoGrid` responsivo (1 coluna no mobile) e paddings laterais reduzidos abaixo de `md`, sem mudar o comportamento do "Show more" *(per phase-07-home-search-frontend/TD-03, phase-07-home-search/TD-06 revision)*.

**Tests:** _(empty — CSS-only breakpoint classes; smoke-gated by build/compile and the existing unit tests staying green)_

**Dependencies:** SI-07.11b (shell e rota `/subscriptions` já no grupo `(main)`), SI-07.0.4 (`VideoGrid`)

**Acceptance criteria:**

- Numa viewport de 375 px, `/watch/{publicId}` não tem rolagem horizontal e mostra player, informações, comentários e, abaixo deles, os vídeos sugeridos.
- Numa viewport de 375 px, `/subscriptions` mostra a lista de canais e o feed em uma coluna, sem rolagem horizontal.
- A partir de `lg`, `/watch/{publicId}` mantém o layout de duas colunas atual.
- `/login`, `/signup` e `/forgot-password` não mudam.

---

## Technical Specifications

### API Contracts

> _BFF tier — frontend-exposed contract. The browser calls the FE-facing route; the route proxies the upstream per the project's documented BFF architecture. First pages of the home grid, the search results and the category list are read server-side by the RSC pages straight from the upstream (per phase-07-home-search-frontend/TD-05) and are not BFF routes._

#### GET /api/videos (SI-07.10)

**forwards-to:** `GET /videos` *(derived: project contract source)*

**Request headers:**
- `X-Forwarded-For`: the visitor address, forwarded by the BFF from the trusted proxy hop *(per phase-07-home-search-frontend/TD-05)*

**Request query parameters:** `limit`, `category`, `cursor` *(derived: project contract source — fields per source; not re-spelled to avoid duplication)*; the grid always sends `limit=24` *(per phase-07-home-search-frontend/TD-05)*

**Response 200 (FE-facing):** `PublicVideoPageDto` `{ items, next_cursor }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*
- 404 CATEGORY_NOT_FOUND: pass-through *(derived: project contract source)*

---

#### GET /api/videos/search (SI-07.10)

**forwards-to:** `GET /videos/search` *(derived: project contract source)*

**Request headers:**
- `X-Forwarded-For`: the visitor address, forwarded by the BFF so the search throttle is per visitor, not site-wide *(per phase-07-home-search-frontend/TD-05)*

**Request query parameters:** `q`, `limit`, `category`, `cursor` *(derived: project contract source — fields per source; not re-spelled to avoid duplication)*; the grid always sends `limit=24` *(per phase-07-home-search-frontend/TD-05)*

**Response 200 (FE-facing):** `PublicVideoPageDto` `{ items, next_cursor }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*
- 404 CATEGORY_NOT_FOUND: pass-through *(derived: project contract source)*
- 429 too many searches from this IP: pass-through *(derived: project contract source)*

---

#### GET /api/channels/me (SI-07.9)

**forwards-to:** `GET /channels/me` *(derived: project contract source)*

**Request headers:**
- `Authorization`: bearer access token read from the iron-session cookie by the BFF, with refresh on 401 *(per phase-07-home-search-frontend/TD-02)*

**Response 200 (FE-facing):** `ChannelProfileDto` — pass-through; the Account panel renders `name` and `nickname` *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 401 missing or invalid access token: pass-through after the refresh attempt fails *(derived: project contract source)*

---

#### GET /api/me/subscriptions (existing — reused by SI-07.11)

**forwards-to:** `GET /me/subscriptions` *(derived: project contract source)*

**Request headers:**
- `Authorization`: bearer access token from the session, with refresh *(per phase-06-social-interactions-frontend/TD-05)*

**Request query parameters:** `limit`, `cursor` *(derived: project contract source — fields per source; not re-spelled to avoid duplication)*; the SideNav requests only the first page, capped at about 7 channels *(per phase-07-home-search-frontend/TD-02)*

**Response 200 (FE-facing):** `SubscribedChannelPageDto` `{ items, next_cursor }` — pass-through *(derived: project contract source; reshape: none)*

**Error responses (FE-facing):**
- 400 VALIDATION_ERROR: pass-through *(derived: project contract source)*
- 401 missing or invalid access token: pass-through *(derived: project contract source)*

---

#### POST /api/auth/logout (existing — reused by SI-07.11)

**forwards-to:** _undetermined — existing Phase 02 route; upstream call (if any) not restated here_

**Set-Cookie / session side-effect:** destroys the iron-session cookie (`session.destroy()`) *(per phase-02-auth-frontend/TD-02)*

**Response (FE-facing):** _undetermined — reused as already implemented in Phase 02; shape not restated here_

**Error responses (FE-facing):** _undetermined — reused as already implemented in Phase 02_

### Authorization Matrix

| Endpoint (FE-facing) | Anonymous | Authenticated | Notes |
|----------------------|-----------|---------------|-------|
| `GET /api/videos` | ✓ | ✓ | Public catalog; visitor address forwarded |
| `GET /api/videos/search` | ✓ | ✓ | Public search; throttled per visitor IP upstream |
| `GET /api/channels/me` | ✗ (401) | ✓ | Account panel only; called after hydration (TD-02) |
| `GET /api/me/subscriptions` | ✗ (401) | ✓ | SideNav subscriptions block hidden for anonymous visitors |
| `POST /api/auth/logout` | — | ✓ | Sign Out in the Account panel |

### UI Contracts

#### Screen: Página inicial (grid + filtro por categoria)

**Route:** `/` (`/?category={slug}` when a chip is active — per phase-07-home-search-frontend/TD-06)
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:143:948`)
**Purpose:** "Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)"

**Auth requirement:** Anonymous _(source: §Authorization Matrix — `GET /api/videos`)_

**Rendering strategy:** Server Component page renders the first page (`GET /videos?limit=24[&category=]` and `GET /categories` read server-side with the visitor address forwarded); a client wrapper loads the next pages through `GET /api/videos` _(source: phase-07-home-search-frontend/TD-05)_

**Reused DS components:**
- `components/home/category-chips.tsx (new)` — TabMenu — chip strip; native horizontal scroll with a right-edge fade, no arrow buttons; first chip "All" (English), the others use names from `GET /categories` (per phase-07-home-search-frontend/TD-06)
- `components/home/home-feed.tsx (new)` — Video grid — data wrapper: newest public videos, filtered by the URL category; loads next pages
- `components/video/video-grid.tsx (new)` — Video grid layout — shared by Home and Search
- `components/video/video-card.tsx` — VideoCard — existing `variant="grid"`; keeps the duration badge (OQ-17 clarification)
- `components/ui/avatar.tsx` — Channel avatar — 40px initials avatar
- `components/ui/spinner.tsx` — ProgressCircular — shown while the next page loads

**Server-connected components:**
- `TabMenu` — verbs: Exibir as categorias disponíveis como filtros da home; Filtrar os vídeos da home pela categoria selecionada | endpoint: upstream `GET /categories` read by the RSC (no BFF route); selecting a chip navigates to `/?category={slug}` | reuse: `components/home/category-chips.tsx (new)`
- `Video grid` — verbs: Exibir grid dos vídeos públicos mais recentes; Exibir os vídeos da categoria selecionada no grid; Carregar automaticamente mais vídeos ao chegar ao fim do grid | endpoint: `GET /api/videos` (§API Contracts → BFF tier) for next pages | reuse: `components/home/home-feed.tsx (new)`

**Behaviors:**

*Rendered states:*
- Loading: grid skeleton modeled on the suggested-videos skeleton on first load; spinner below the grid while a next page loads
- Empty: short centered message for an empty catalog or a category with no videos
- Success: grid of `VideoCard variant="grid"` (thumbnail, title, channel, views, relative publish time); infinite scroll via an `IntersectionObserver` sentinel (per phase-07-home-search-frontend/TD-07); sentinel and spinner hidden at end of list
- Error: first-page error shows a short centered message; next-page error shows `components/subscriptions/load-more-button.tsx` as a manual retry (per phase-07-home-search/TD-06)

*Interactions:*
- Chip click → navigates to `/?category={slug}` ("All" → `/`), server-renders the filtered first page and resets the scroll list
- Sentinel enters viewport → loads the next page through `GET /api/videos` with the current `cursor`

**Error Catalog → UX mapping:**

| errorCode (from §Error Catalog) | UX treatment |
|---------------------------------|--------------|
| `CATEGORY_NOT_FOUND` | Stale slug redirects to `/` (per phase-07-home-search-frontend/TD-06) |
| `VALIDATION_ERROR` | Next-page error state with the "Show more" retry button |

**Client-side validation mirror:** not applicable (no form on this screen).

**Accessibility notes:**
- Active chip carries `aria-current`; chips are links, keyboard reachable in the scroll strip
- Follow DS defaults for focus-visible

#### Screen: Resultados de busca

**Route:** `/search?q={term}` (per phase-07-home-search-frontend/TD-04)
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=2724-2139 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:2724:2139`) — visual reference: Home main content without the chips
**Purpose:** "Barra de busca (pesquisa por título e canal)"

**Auth requirement:** Anonymous _(source: §Authorization Matrix — `GET /api/videos/search`)_

**Rendering strategy:** Server Component page renders the first page (`GET /videos/search?q=&limit=24`, visitor address forwarded); a client wrapper loads the next pages through `GET /api/videos/search` _(source: phase-07-home-search-frontend/TD-05)_

**Reused DS components:**
- `components/search/search-results.tsx (new)` — Search results grid — data wrapper rendering the shared grid layout
- `components/video/video-grid.tsx (new)` — Video grid layout — shared with Home
- `components/video/video-card.tsx` — VideoCard — `variant="grid"`
- `components/ui/avatar.tsx` — Channel avatar
- `components/ui/spinner.tsx` — ProgressCircular

**Server-connected components:**
- `Search results grid` — verbs: Exibir vídeos cujo título ou canal corresponde ao termo pesquisado; Carregar mais resultados da busca ao rolar até o fim da lista | endpoint: `GET /api/videos/search` (§API Contracts → BFF tier) for next pages | reuse: `components/search/search-results.tsx (new)`

**Behaviors:**

*Rendered states:*
- Loading: grid skeleton on first load; spinner while a next page loads
- Empty: short centered "no results" message
- Success: heading with the searched term (e.g., "Results for “term”") above the grid (per phase-07-home-search-frontend/TD-04 revision); infinite scroll as on Home
- Error: invalid or missing `q` (< 2 or > 100 characters after trim) shows a short message without calling the upstream; 429 and first-page errors show a short centered message; next-page error shows the "Show more" retry button

*Interactions:*
- Sentinel enters viewport → loads the next page through `GET /api/videos/search` with `q` and `cursor`

**Error Catalog → UX mapping:**

| errorCode (from §Error Catalog) | UX treatment |
|---------------------------------|--------------|
| `VALIDATION_ERROR` | Short message asking for a 2–100 character term |
| 429 (search throttle) | Short "too many searches, try again in a moment" message; next page offers the retry button |
| `CATEGORY_NOT_FOUND` | _TBD — implementer decides per screen_ (search UI sends no category in this slice) |

**Client-side validation mirror:**
- `q`: required, 2–100 characters after trim (mirrors the upstream rule; per phase-07-home-search/TD-07)

**Accessibility notes:**
- Results heading is the page `<h1>`; follow DS defaults

#### Screen: Shell de navegação (TopNav, SideNav, painel da conta)

**Route:** shared layout for `/`, `/search`, `/subscriptions`; TopNav also on `/watch/[publicId]` (route-group layouts per phase-07-home-search-frontend/TD-01)
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-1267 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:150:1267`); SideNav 150:959
**Purpose:** "Header/navbar com logo, barra de busca, botão de login/avatar e navegação"

**Auth requirement:** Mixed — specify manually per screen Observations hint. _(the shell renders for anonymous visitors with a login button; the subscriptions block, avatar and Account panel are authenticated-only)_

**Rendering strategy:** Shell server-renders from the session (login button vs avatar initials from `session.channelSlug`); SideNav subscriptions and the Account panel fetch through the BFF on the client after hydration _(source: phase-07-home-search-frontend/TD-02)_

**Reused DS components:**
- `components/layout/top-nav.tsx (new)` — TopNav — menu + logo, search field, avatar or login button
- `components/ui/icon-button.tsx` — Menu button / Close button
- `components/icons/menu-icon.tsx (new)` — Menu icon
- `components/auth/brand-logo.tsx` — BrandLogo — link to `/`
- `components/ui/input.tsx` — Search input
- `components/icons/search-icon.tsx (new)` — Search icon — also replaces the field below `md` (per phase-07-home-search-frontend/TD-03)
- `components/ui/avatar.tsx` — Account / Profile / Channel row avatars — initials fallback
- `components/layout/side-nav.tsx (new)` — SideNav — inline from `lg` (collapses to an icon rail), drawer below `lg` with the logo at its top (per phase-07-home-search-frontend/TD-03)
- `components/icons/home-icon.tsx (new)` — Home icon
- `components/icons/subscriptions-icon.tsx (new)` — Subscriptions icon
- `components/subscriptions/subscribed-channels.tsx` — Subscribed channels list — configurable title "Subscriptions", compact empty state (per phase-07-home-search-frontend/TD-02)
- `components/ui/sheet.tsx (new)` — Overlay / drawer / Account panel container (shadcn Sheet, per phase-07-home-search-frontend/TD-03)
- `components/layout/account-panel.tsx (new)` — Account panel / Aside
- `components/icons/close-icon.tsx (new)` — Close icon
- `components/icons/sign-out-icon.tsx (new)` — Sign-out icon
- Hidden, not rendered: voice search, mic, "+", "Your videos", "Liked videos", "Edit Channel", the "You" heading (inventory user decisions)

**Server-connected components:**
- `Search field` — verbs: Pesquisar vídeos por título ou nome do canal | endpoint: none — submit-only form navigating to `/search?q=` (per phase-07-home-search-frontend/TD-04) | reuse: new
- `Account avatar` — verbs: Exibir avatar do usuário logado ou botão de login conforme a sessão | endpoint: none — reads the session server-side | reuse: `components/ui/avatar.tsx`
- `Subscribed channels list (SideNav)` — verbs: Exibir os canais em que o usuário está inscrito na navegação lateral | endpoint: `GET /api/me/subscriptions` (§API Contracts → BFF tier) | reuse: `components/subscriptions/subscribed-channels.tsx`
- `Account panel / Aside` — verbs: Exibir nome e @nickname do canal do usuário no painel da conta | endpoint: `GET /api/channels/me` (§API Contracts → BFF tier) | reuse: `components/layout/account-panel.tsx (new)`
- `Menu item "Sign Out"` — verbs: Encerrar a sessão do usuário | endpoint: `POST /api/auth/logout` (§API Contracts → BFF tier) | reuse: new

**Behaviors:**

*Rendered states:*
- Loading: SideNav subscriptions skeleton rows; Account panel loading skeleton
- Empty: compact "no subscriptions" text in the SideNav block
- Success: first page of subscriptions (cap ~7) plus a "Show all" link to `/subscriptions` when more exist; Account panel shows channel name and @nickname
- Error: SideNav subscriptions degrade silently; Account panel shows short error text with Sign Out still available

*Interactions:*
- Menu button → from `lg` toggles the SideNav between expanded and icon rail; below `lg` (and on `/watch`) opens the drawer
- Avatar click → opens the Account panel (Sheet); overlay or close button closes it
- Search submit → navigates to `/search?q={trimmed term}`; field pre-filled with `q` on `/search`; below `md` the search icon expands the field
- Sign Out → `POST /api/auth/logout`, then the shell re-renders as anonymous

**Error Catalog → UX mapping:**

| errorCode (from §Error Catalog) | UX treatment |
|---------------------------------|--------------|
| 401 (`/api/channels/me`, `/api/me/subscriptions`) | Treat as signed out: hide the block, keep the login button |
| `VALIDATION_ERROR` | _TBD — implementer decides per screen_ |

**Client-side validation mirror:**
- `q`: trimmed, 2–100 characters before navigating (mirrors phase-07-home-search/TD-07)

**Accessibility notes:**
- Active nav item uses `bg-accent` + `aria-current` (OQ-13 clarification)
- Drawer and Account panel use the Sheet's focus trap; Escape closes them
- Standard hover/focus-visible states

### UI ↔ API Traceability Matrix

| Verb | Component | Screen | Endpoint (from API Contracts) | TD ref |
|------|-----------|--------|-------------------------------|--------|
| Exibir grid dos vídeos públicos mais recentes | Video grid | / | GET /api/videos → forwards-to GET /videos (next pages; first page via RSC) | phase-07-home-search-frontend/TD-05 |
| Exibir as categorias disponíveis como filtros da home | TabMenu | / | — (RSC reads upstream GET /categories; no BFF route) | phase-07-home-search-frontend/TD-06 |
| Filtrar os vídeos da home pela categoria selecionada | TabMenu | / | — (navigation to /?category=) | phase-07-home-search-frontend/TD-06 |
| Exibir os vídeos da categoria selecionada no grid | Video grid | / | GET /api/videos → forwards-to GET /videos | phase-07-home-search-frontend/TD-05 |
| Carregar automaticamente mais vídeos ao chegar ao fim do grid | Video grid | / | GET /api/videos → forwards-to GET /videos | phase-07-home-search-frontend/TD-07 |
| Exibir vídeos cujo título ou canal corresponde ao termo pesquisado | Search results grid | /search | GET /api/videos/search → forwards-to GET /videos/search (next pages; first page via RSC) | phase-07-home-search-frontend/TD-05 |
| Carregar mais resultados da busca ao rolar até o fim da lista | Search results grid | /search | GET /api/videos/search → forwards-to GET /videos/search | phase-07-home-search-frontend/TD-07 |
| Pesquisar vídeos por título ou nome do canal | Search field | shell | — (submit-only navigation to /search?q=) | phase-07-home-search-frontend/TD-04 |
| Exibir avatar do usuário logado ou botão de login conforme a sessão | Account avatar | shell | — (server reads session) | phase-07-home-search-frontend/TD-02 |
| Exibir os canais em que o usuário está inscrito na navegação lateral | Subscribed channels list | shell | GET /api/me/subscriptions → forwards-to GET /me/subscriptions | phase-07-home-search-frontend/TD-02 |
| Exibir nome e @nickname do canal do usuário no painel da conta | Account panel / Aside | shell | GET /api/channels/me → forwards-to GET /channels/me | phase-07-home-search-frontend/TD-02 |
| Encerrar a sessão do usuário | Menu item "Sign Out" | shell | POST /api/auth/logout | phase-02-auth-frontend/TD-02 |

_Capabilities marked in `## Non-UI / Deferred Capabilities` are excluded from this matrix._

---

## Dependency Map

```
SI-07.0.1 (root — shadcn sheet)
├── SI-07.0.2 — depends on SI-07.0.1 (tests the installed Sheet)
└── SI-07.0.5 — depends on SI-07.0.1 + SI-07.0.3 (Account panel/drawer use Sheet and the shell icons)
    └── SI-07.11.0 — depends on SI-07.0.1, SI-07.0.3, SI-07.0.5 (audit reads the shell DS files from disk)
        └── SI-07.11a — depends on SI-07.11.0 + SI-07.0.1, SI-07.0.3, SI-07.0.5 (applies drift decisions, builds layouts)
            ├── SI-07.11b — depends on SI-07.11a + SI-07.9 (wiring: session, BFF reads, Sign Out, search submit, route groups)
            │   ├── SI-07.15b — also depends on SI-07.11b (TopNav search navigates to /search and pre-fills q)
            │   └── SI-07.16 — depends on SI-07.11b + SI-07.0.4 (/subscriptions moved into (main); responsive retrofit)
            ├── SI-07.14a — also depends on SI-07.11a ((main) group layout)
            └── SI-07.15a — also depends on SI-07.11a ((main) group layout)
SI-07.0.3 (root — shell icons)
SI-07.0.4 (root — listing composites)
├── SI-07.14.0 — depends on SI-07.0.4 (audit reads grid/chips/feed)
│   └── SI-07.14a — depends on SI-07.14.0 + SI-07.0.4, SI-07.11a (home visual shell + grid skeleton)
│       ├── SI-07.14b — depends on SI-07.14a + SI-07.10, SI-07.12, SI-07.13 (home wiring)
│       └── SI-07.15a — also depends on SI-07.14a (reuses video-grid-skeleton)
└── SI-07.15.0 — depends on SI-07.0.4 (audit reads search-results/grid)
    └── SI-07.15a — depends on SI-07.15.0 + SI-07.0.4, SI-07.11a, SI-07.14a (search visual shell)
        └── SI-07.15b — depends on SI-07.15a + SI-07.10, SI-07.12, SI-07.13, SI-07.11b (search wiring)
SI-07.9 (root — BFF GET /api/channels/me)
└── SI-07.11b — consumes GET /api/channels/me in the Account panel
SI-07.10 (root — BFF GET /api/videos + /api/videos/search, contract aliases, MSW handlers)
├── SI-07.13 — depends on SI-07.10 (Category aliases + MSW handlers for the server-side reads)
│   ├── SI-07.14b — first page of the home grid and categories
│   └── SI-07.15b — first page of the search results
├── SI-07.14b — next pages through GET /api/videos
└── SI-07.15b — next pages through GET /api/videos/search
SI-07.12 (root, independent — shared cursor list hook + infinite-scroll sentinel)
├── SI-07.14b — home infinite scroll
└── SI-07.15b — search infinite scroll
```

Cross-slice: every BFF route in this slice forwards to endpoints delivered by sibling `phase-07-home-search` (SI-07.1–SI-07.8, merged in PR #16) — no open backend dependency.

---

## Deliverables

- [ ] SI-07.0.1 — Infra: install batch shadcn primitives
- [ ] SI-07.0.2 — Tests shadcn batch (sheet)
- [ ] SI-07.0.3 — Custom-business simple group: close-icon + home-icon + menu-icon + search-icon + sign-out-icon + subscriptions-icon
- [ ] SI-07.0.4 — Custom-business simple group: category-chips + home-feed + search-results + video-grid
- [ ] SI-07.0.5 — Custom-business simple group: account-panel + side-nav + top-nav
- [ ] SI-07.9 — BFF Route Handler: GET /api/channels/me
- [ ] SI-07.10 — BFF Route Handlers: GET /api/videos e GET /api/videos/search
- [ ] SI-07.11.0 — Drift audit: Shell de navegação (TopNav, SideNav, painel da conta)
- [ ] SI-07.11a — Tela de Shell de navegação (TopNav, SideNav, painel da conta) (visual shell)
- [ ] SI-07.11b — Tela de Shell de navegação (TopNav, SideNav, painel da conta) (lógica & wiring)
- [ ] SI-07.12 — Hook compartilhado de listas com cursor e sentinel de scroll infinito
- [ ] SI-07.13 — Leituras server-side das listagens com o endereço do visitante
- [ ] SI-07.14.0 — Drift audit: Página inicial (grid + filtro por categoria)
- [ ] SI-07.14a — Tela de Página inicial (grid + filtro por categoria) (visual shell)
- [ ] SI-07.14b — Tela de Página inicial (grid + filtro por categoria) (lógica & wiring)
- [ ] SI-07.15.0 — Drift audit: Resultados de busca
- [ ] SI-07.15a — Tela de Resultados de busca (visual shell)
- [ ] SI-07.15b — Tela de Resultados de busca (lógica & wiring)
- [ ] SI-07.16 — Layout responsivo de `/watch/[publicId]` e `/subscriptions`

**Per-screen deliverables:**

- [ ] Screen Página inicial (grid + filtro por categoria) (`/`) is routable
- [ ] Screen Página inicial (grid + filtro por categoria) (`/`) renders loading, success, and error states
- [ ] Screen Página inicial (grid + filtro por categoria) (`/`) passes component tests (per testing-guide-next-frontend layers)
- [ ] Screen Resultados de busca (`/search`) is routable
- [ ] Screen Resultados de busca (`/search`) renders loading, success, and error states
- [ ] Screen Resultados de busca (`/search`) passes component tests (per testing-guide-next-frontend layers)
- [ ] Screen Shell de navegação (shared layout of `/`, `/search`, `/subscriptions`; TopNav on `/watch/[publicId]`) is routable
- [ ] Screen Shell de navegação renders loading, success, and error states (SideNav subscriptions block, Account panel)
- [ ] Screen Shell de navegação passes component tests (per testing-guide-next-frontend layers)

**Full test suites:**

- [ ] Frontend tests pass (`cd next-frontend && npm test`)
- [ ] E2E tests pass (`cd next-frontend && npm run test:e2e`) — Playwright on the host against the containerized dev server with `MSW_ENABLED=true`
- [ ] Type/compilation checks pass (`cd next-frontend && npx tsc --noEmit`)
- [ ] Lint passes (`cd next-frontend && npm run lint`)
- [ ] Project builds successfully (`cd next-frontend && npm run build`)
