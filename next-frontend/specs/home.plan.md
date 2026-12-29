---
subproject: frontend
runner: playwright
scope: phase-07-home-search-frontend
si: SI-07.14b
target_file: tests/home.e2e-spec.ts
---

# Página inicial (grid + filtro por categoria) — Test Plan

## Application Overview

A rota `/` é um async Server Component público. Ela lê `category` de `searchParams` e busca server-side, sem cache e com o endereço do visitante encaminhado, a lista de categorias (`GET /categories`) e a primeira página do catálogo (`GET /videos?limit=24[&category=]`). Um slug desconhecido (`404 CATEGORY_NOT_FOUND`) redireciona para `/`. A faixa de chips ("All" + categorias, scroll horizontal nativo) navega para `/?category={slug}`. O grid (`VideoCard variant="grid"`: thumbnail, duration badge, título, canal, "{views} • {data relativa}") carrega as próximas páginas por scroll infinito: um sentinel observado por `IntersectionObserver` chama `GET /api/videos` com `limit=24`, `category` e `cursor`; um spinner aparece enquanto carrega; ao fim da lista o sentinel some. Falha numa próxima página mantém os cards e mostra "Show more" como retry manual. Catálogo vazio ou categoria sem vídeos mostra uma mensagem curta.

## Test Scenarios

### 1. Página inicial com grid de vídeos e filtro por categoria

**Setup:** `next-frontend/tests/fixtures.ts` (MSW network fixture auto-applied; server-side upstream faked via `instrumentation.ts`, no browser `page.route()` of `/api/**`). Fixtures reservadas exigidas de SI-07.10 em `mocks/handlers/`:
- `GET /categories` traz o seed de categorias, incluindo uma com vídeos (ex.: `educacao`) e uma reservada sem vídeos (ex.: `documentarios`).
- `GET /videos` sem categoria: primeira página com 24 vídeos e `next_cursor`; segunda página com menos de 24 vídeos e `next_cursor: null`.
- `GET /videos?category=educacao`: só vídeos dessa categoria, numa única página.
- `GET /videos?category=documentarios`: `{ items: [], next_cursor: null }`.
- `GET /videos?category={slug desconhecido}`: `404` com `error: "CATEGORY_NOT_FOUND"`.
- Categoria reservada `falha-proxima` (presente em `/categories`): primeira página com `next_cursor`; a página seguinte responde `500` na primeira chamada e `200` na segunda.

#### 1.1. grid-renderizado-no-servidor

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante faz `GET /` via `page.request` (HTML bruto, sem JavaScript)
    - expect: o HTML contém o título do primeiro vídeo do fixture
  2. Visitante anônimo navega para `/`
    - expect: o grid mostra 24 cards na ordem do fixture (mais recente primeiro), cada um com thumbnail, título, nome do canal e "{views} • {data relativa}"
    - expect: o chip "All" está com `aria-current="page"`
  3. Visitante clica no primeiro card
    - expect: a URL passa a ser `/watch/{public_id}` do vídeo clicado

#### 1.2. chip-filtra-por-categoria

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante em `/` clica no chip da categoria `educacao`
    - expect: a URL passa a ser `/?category=educacao`
    - expect: o chip da categoria fica com `aria-current="page"` e o chip "All" deixa de ter
    - expect: o grid mostra só os vídeos do fixture dessa categoria
  2. Visitante clica no chip "All"
    - expect: a URL passa a ser `/` e o grid volta a mostrar os 24 vídeos mais recentes

#### 1.3. slug-desconhecido-redireciona

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante navega para `/?category=slug-inexistente`
    - expect: a URL final é `/`
    - expect: o grid mostra os vídeos mais recentes e o chip "All" está ativo

#### 1.4. scroll-infinito-ate-o-fim

**Covers AC:** #4
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante em `/` rola até o fim do grid
    - expect: uma requisição `GET /api/videos` com `limit=24` e `cursor` responde `200`
    - expect: um spinner aparece abaixo do grid enquanto a requisição está pendente
    - expect: os cards da segunda página são acrescentados após os 24 existentes
  2. Visitante rola novamente até o fim
    - expect: nenhuma nova requisição a `/api/videos` é feita e nenhum spinner aparece (sem `next_cursor`)

#### 1.5. falha-na-proxima-pagina-oferece-retry

**Covers AC:** #5
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante navega para `/?category=falha-proxima` e rola até o fim do grid
    - expect: a requisição `GET /api/videos?…cursor=…` responde `500`
    - expect: os cards já exibidos permanecem e o botão "Show more" aparece
  2. Visitante clica em "Show more"
    - expect: a nova requisição responde `200` e os cards da página seguinte são acrescentados
    - expect: o botão "Show more" some

#### 1.6. categoria-sem-videos-mostra-vazio

**Covers AC:** #6
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante clica no chip da categoria `documentarios`
    - expect: a URL passa a ser `/?category=documentarios`
    - expect: uma mensagem curta de lista vazia aparece no lugar do grid e nenhum card é renderizado

### 2. Layout responsivo para dispositivos móveis

**Setup:** mesmo do grupo 1; viewport 375×812 via `page.setViewportSize`.

#### 2.1. grid-e-chips-no-mobile

**Covers AC:** #1, #2
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante abre `/` numa viewport de 375×812
    - expect: a página não tem rolagem horizontal
    - expect: o grid mostra os cards em uma coluna
    - expect: a faixa de chips rola horizontalmente sem setas e o chip `educacao` continua alcançável e clicável
