---
subproject: frontend
runner: playwright
scope: phase-06-social-interactions-frontend
si: SI-06.14b
target_file: tests/subscriptions.e2e-spec.ts
---

# Área de inscrições (feed dos canais seguidos) — Test Plan

## Application Overview

A rota `/subscriptions` é um async Server Component protegido por um guard de sessão na própria página. Sem sessão, ou com 401 do upstream, a página redireciona para `/login?next=/subscriptions`. Com sessão, ela lê server-side e sem cache a primeira página dos canais seguidos (`GET /me/subscriptions`) e a do feed de vídeos desses canais, mais recentes primeiro (`GET /me/subscriptions/videos`). "Show more channels" e o "Show more" do feed são Client Components que chamam o BFF (`/api/me/subscriptions?cursor=`, `/api/me/subscriptions/videos?cursor=`), acrescentam itens e mostram um spinner enquanto carregam. Cada card usa a variante grid do `VideoCard`. Uma faixa de cabeçalho no root layout mostra o link "Subscriptions" apenas para usuários logados.

## Test Scenarios

### 1. Exibir canais seguidos e carregar o feed de vídeos dos canais seguidos

**Setup:** `next-frontend/tests/fixtures.ts` (MSW network fixture auto-applied; server-side upstream faked via `instrumentation.ts`, no browser `page.route()` of `/api/**`). Fixtures reservadas exigidas de SI-06.2 em `mocks/handlers/channels.ts`:
- Usuário de login padrão:
  - A primeira página de `GET /me/subscriptions` traz 6 canais com `next_cursor`; a segunda traz mais canais com `next_cursor: null`.
  - A primeira página de `GET /me/subscriptions/videos` traz 8 vídeos com `next_cursor`; a segunda traz mais vídeos com `next_cursor: null`.
- Login com o e-mail reservado `no-subs@example.com`: sessão cujas duas listas vêm vazias.

#### 1.1. anonimo-redirecionado-para-login

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Visitante anônimo (sem cookie de sessão) navega para `/subscriptions`
    - expect: a URL passa a ser `/login?next=/subscriptions`
  2. Visitante faz login com credenciais válidas
    - expect: após o login a URL passa a ser `/subscriptions`

#### 1.2. logado-ve-canais-e-feed

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário logado navega para `/subscriptions`
    - expect: a página tem um único `<h1>` "Subscriptions"
    - expect: a lista de canais mostra 6 linhas, cada uma um link para `/channels/{nickname}` com avatar de iniciais e nome
    - expect: o feed mostra 8 cards na ordem do fixture (mais recente primeiro), cada um com thumbnail, duration badge, título, nome do canal e "{views} • {data relativa}"
  2. Usuário clica no primeiro card do feed
    - expect: a URL passa a ser `/watch/{public_id}` do vídeo clicado

#### 1.3. show-more-acrescenta-e-some

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário logado em `/subscriptions` clica em "Show more" no feed
    - expect: o botão fica com `aria-busy="true"` e mostra o spinner enquanto a requisição `GET /api/me/subscriptions/videos?cursor=…` está pendente
    - expect: os novos cards são acrescentados após os 8 existentes
    - expect: o botão "Show more" some (sem `next_cursor`)
  2. Usuário clica em "Show more channels"
    - expect: a requisição `GET /api/me/subscriptions?cursor=…` responde `200` e novas linhas de canal são acrescentadas
    - expect: o botão "Show more channels" some

#### 1.4. sem-inscricoes-estado-vazio

**Covers AC:** #4
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário faz login com `no-subs@example.com` e navega para `/subscriptions`
    - expect: a mensagem "You're not subscribed to any channel yet" é exibida
    - expect: nenhum card de vídeo e nenhum botão "Show more" são renderizados

#### 1.5. link-subscriptions-so-para-logado

**Covers AC:** #5
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Visitante anônimo navega para `/`
    - expect: a faixa de cabeçalho mostra o logo com link para `/` e nenhum link "Subscriptions"
  2. Visitante faz login com credenciais válidas
    - expect: a faixa de cabeçalho passa a mostrar o link "Subscriptions"
  3. Usuário clica em "Subscriptions"
    - expect: a URL passa a ser `/subscriptions`
