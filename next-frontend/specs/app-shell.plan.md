---
subproject: frontend
runner: playwright
scope: phase-07-home-search-frontend
si: SI-07.11b
target_file: tests/app-shell.e2e-spec.ts
---

# Shell de navegação (TopNav, SideNav, painel da conta) — Test Plan

## Application Overview

O shell de navegação é composto por layouts de grupo sob o único root layout: `app/(main)/layout.tsx` envolve `/`, `/search` e `/subscriptions` com TopNav + SideNav, e `app/watch/layout.tsx` mostra só a TopNav (SideNav como drawer). Os layouts são Server Components que leem a sessão: visitante anônimo vê o botão "Sign in"; usuário logado vê um avatar com as iniciais derivadas de `session.channelSlug`. Após a hidratação, o bloco de inscrições da SideNav busca `GET /api/me/subscriptions?limit=7` (até 7 canais + link "Show all" para `/subscriptions` quando há `next_cursor`), e o Account panel (Sheet) busca `GET /api/channels/me` na primeira abertura para mostrar nome e @nickname. "Sign Out" chama `POST /api/auth/logout` e re-renderiza o shell como anônimo via `router.refresh()`. O campo de busca só navega para `/search?q={termo}` com 2–100 caracteres após trim. O header strip da Fase 06 foi removido; as páginas de autenticação seguem sem shell.

## Test Scenarios

### 1. Header/navbar com logo, barra de busca, botão de login/avatar e navegação

**Setup:** `next-frontend/tests/fixtures.ts` (MSW network fixture auto-applied; server-side upstream faked via `instrumentation.ts`, no browser `page.route()` of `/api/**`). Fixtures reservadas exigidas em `mocks/handlers/`:
- Usuário de login padrão (`owner@example.com`, `channelSlug` com duas palavras, ex.: `code-master` → iniciais "CM"):
  - `GET /me/subscriptions` (primeira página) traz 6 canais com `next_cursor` não nulo.
  - `GET /channels/me` traz `name` e `nickname` do canal do usuário.
- Login com o e-mail reservado `no-subs@example.com`: `GET /me/subscriptions` vem vazio.
- `GET /videos` e `GET /categories` respondem com o catálogo padrão (SI-07.10), para que `/` renderize.

#### 1.1. anonimo-ve-sign-in-sem-subscriptions

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante anônimo (sem cookie de sessão) navega para `/`
    - expect: a TopNav mostra o logo com link para `/`, o campo de busca e o botão "Sign in"
    - expect: nenhum avatar de conta é exibido na TopNav
    - expect: a SideNav mostra o item "Home" com `aria-current="page"` e não mostra o item "Subscriptions" nem o bloco de canais inscritos
  2. Visitante clica em "Sign in"
    - expect: a URL passa a ser `/login` (com ou sem `?next=`)

#### 1.2. logado-ve-avatar-e-canais-inscritos

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Usuário faz login com credenciais válidas e navega para `/`
    - expect: a TopNav mostra o avatar com as iniciais do canal (ex.: "CM") e não mostra o botão "Sign in"
    - expect: a SideNav mostra o item "Subscriptions" e o bloco "Subscriptions" com 6 linhas de canal, cada uma um link para `/channels/{nickname}`
    - expect: o link "Show all" é exibido abaixo das linhas
  2. Usuário clica em "Show all"
    - expect: a URL passa a ser `/subscriptions`
  3. Usuário faz logout, faz login com `no-subs@example.com` e navega para `/`
    - expect: o bloco de inscrições mostra o estado vazio compacto e nenhum link "Show all"

#### 1.3. account-panel-e-sign-out

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Usuário logado em `/` clica no avatar da TopNav
    - expect: o Account panel abre como diálogo e a requisição `GET /api/channels/me` responde `200`
    - expect: o painel mostra o nome e o @nickname do canal do usuário e o item "Sign Out"
    - expect: os itens "Your videos", "Liked videos" e "Edit Channel" não aparecem
  2. Usuário pressiona Escape
    - expect: o painel fecha e o foco volta ao avatar
  3. Usuário registra um marcador em `window` (ex.: `window.__shellMarker = 1`), reabre o painel e clica em "Sign Out"
    - expect: a requisição `POST /api/auth/logout` responde `204`
    - expect: a TopNav passa a mostrar o botão "Sign in" e a SideNav deixa de mostrar "Subscriptions"
    - expect: o marcador em `window` continua definido (o shell mudou sem recarregar a página)

#### 1.4. busca-navega-com-termo-valido

**Covers AC:** #4
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante em `/` digita "  ab  " no campo de busca e envia o formulário (Enter)
    - expect: a URL passa a ser `/search?q=ab`
    - expect: o campo de busca aparece preenchido com "ab"
  2. Visitante substitui o termo por "a" e envia
    - expect: a URL continua `/search?q=ab` (não houve navegação)
  3. Visitante substitui o termo por um texto de 101 caracteres e envia
    - expect: a URL continua `/search?q=ab`

#### 1.5. shell-persiste-na-navegacao-e-fora-das-telas-de-auth

**Covers AC:** #5, #6
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Usuário logado navega para `/` e registra um marcador em `window`
    - expect: nenhum elemento com `data-slot="header-strip"` existe na página
  2. Usuário clica no item "Subscriptions" da SideNav
    - expect: a URL passa a ser `/subscriptions` e o item "Subscriptions" fica com `aria-current="page"`
    - expect: o marcador em `window` continua definido
  3. Usuário clica no item "Home" da SideNav
    - expect: a URL passa a ser `/` e o marcador em `window` continua definido
  4. Usuário faz logout e navega para `/login`
    - expect: nem a TopNav nem a SideNav do shell são renderizadas na página de login

### 2. Layout responsivo para dispositivos móveis

**Setup:** mesmo do grupo 1; viewport alterada por cenário com `page.setViewportSize`.

#### 2.1. menu-drawer-abaixo-de-lg-e-rail-a-partir-de-lg

**Covers AC:** #5
**Source:** auto
**Last sync:** 2026-12-29T04:03:02Z

**Steps:**
  1. Visitante abre `/` numa viewport de 375×812
    - expect: a SideNav inline não está visível e a página não tem rolagem horizontal
    - expect: o campo de busca aparece recolhido como botão de ícone
  2. Visitante clica no botão de menu
    - expect: um drawer abre com o logo no topo e os itens de navegação; Escape fecha o drawer
  3. Visitante abre `/` numa viewport de 1440×900 e clica no botão de menu
    - expect: a SideNav passa da versão expandida para o rail de ícones com rótulos curtos, sem abrir drawer
  4. Visitante navega para `/watch/{public_id}` de um vídeo do catálogo na mesma viewport e clica no botão de menu
    - expect: a navegação abre como drawer
