---
subproject: frontend
runner: playwright
scope: phase-07-home-search-frontend
si: SI-07.15b
target_file: tests/search.e2e-spec.ts
---

# Resultados de busca — Test Plan

## Application Overview

A rota `/search?q={termo}` é um async Server Component público. Ela faz trim de `q`; com 2–100 caracteres, busca server-side, sem cache e com o endereço do visitante encaminhado, a primeira página de `GET /videos/search?q=&limit=24` (título ou nome do canal) e renderiza o heading `<h1>` "Results for “{termo}”" acima do grid de `VideoCard variant="grid"`. `q` ausente ou fora do limite mostra uma mensagem pedindo um termo de 2–100 caracteres, sem consultar a API. O 429 do throttle de busca mostra "Too many searches — try again in a moment.". As próximas páginas carregam por scroll infinito via `GET /api/videos/search` com `q`, `limit=24` e `cursor`; falha numa próxima página mantém os resultados e mostra "Show more" como retry. Zero resultados mostra "No results".

## Test Scenarios

### 1. Barra de busca (pesquisa por título e canal)

**Setup:** `next-frontend/tests/fixtures.ts` (MSW network fixture auto-applied; server-side upstream faked via `instrumentation.ts`, no browser `page.route()` of `/api/**`). Fixtures reservadas exigidas de SI-07.10 em `mocks/handlers/videos.ts` (handler de `/videos/search` registrado antes de `/videos/:id`):
- `q=react`: primeira página com 24 vídeos (títulos ou canais contendo "react") e `next_cursor`; segunda página com `next_cursor: null`.
- `q=sem-resultados`: `{ items: [], next_cursor: null }`.
- `q=throttled`: `429` com o corpo do throttler.
- `q=throttled-next`: primeira página com `next_cursor`; a página seguinte responde `429` na primeira chamada e `200` na segunda.
- `q` com menos de 2 ou mais de 100 caracteres após trim: `400` com `error: "VALIDATION_ERROR"` (não deve ser alcançado pela página).

#### 1.1. resultados-com-heading-do-termo

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante faz `GET /search?q=react` via `page.request` (HTML bruto, sem JavaScript)
    - expect: o HTML contém "Results for “react”" e o título do primeiro vídeo do fixture
  2. Visitante em `/` digita "react" no campo de busca da TopNav e envia
    - expect: a URL passa a ser `/search?q=react`
    - expect: a página tem um único `<h1>` "Results for “react”"
    - expect: o grid mostra 24 cards na ordem do fixture, sem faixa de chips
  3. Visitante clica no primeiro card
    - expect: a URL passa a ser `/watch/{public_id}` do vídeo clicado

#### 1.2. scroll-infinito-nos-resultados

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante em `/search?q=react` rola até o fim do grid
    - expect: uma requisição `GET /api/videos/search` com `q=react`, `limit=24` e `cursor` responde `200`
    - expect: um spinner aparece enquanto a requisição está pendente e os novos cards são acrescentados após os 24 existentes
  2. Visitante rola novamente até o fim
    - expect: nenhuma nova requisição a `/api/videos/search` é feita (sem `next_cursor`)

#### 1.3. termo-invalido-sem-consulta

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante navega para `/search`
    - expect: uma mensagem pedindo um termo de 2–100 caracteres é exibida e nenhum card é renderizado
  2. Visitante navega para `/search?q=%20a%20`
    - expect: a mesma mensagem é exibida e nenhum card é renderizado
  3. Visitante navega para `/search?q=` seguido de 101 caracteres
    - expect: a mesma mensagem é exibida e nenhuma requisição do navegador a `/api/videos/search` é feita

#### 1.4. busca-limitada-pelo-throttle

**Covers AC:** #4
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante navega para `/search?q=throttled`
    - expect: a mensagem "Too many searches — try again in a moment." é exibida e nenhum card é renderizado
  2. Visitante navega para `/search?q=throttled-next` e rola até o fim do grid
    - expect: a requisição `GET /api/videos/search?…cursor=…` responde `429`
    - expect: os resultados já exibidos permanecem e o botão "Show more" aparece
  3. Visitante clica em "Show more"
    - expect: a nova requisição responde `200`, os cards da página seguinte são acrescentados e o botão some

#### 1.5. busca-sem-resultados

**Covers AC:** #5
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante navega para `/search?q=sem-resultados`
    - expect: o heading "Results for “sem-resultados”" é exibido
    - expect: a mensagem "No results" aparece no lugar do grid e nenhum card é renderizado
