---
subproject: backend
runner: jest+supertest
scope: phase-07-home-search
si: SI-07.7
target_file: test/videos-search.e2e-spec.ts
---

# GET /videos/search — Search Test Plan

## Application Overview

`GET /videos/search` atende a barra de busca: sem login, lista vídeos publicados, públicos e prontos cujo título, nome do canal ou nickname do canal contém `q` (sem diferenciar acento nem caixa). Vídeos que casaram pelo título vêm antes dos que casaram só pelo canal; dentro de cada grupo, mais novos primeiro. `q` é obrigatório (trim, 2–100 caracteres), `category` é opcional (slug desconhecido → `404 CATEGORY_NOT_FOUND`), o cursor é próprio da busca (cursor do catálogo é recusado) e cada IP tem um limite próprio (`SEARCH_RATE_LIMIT` por `SEARCH_RATE_TTL_SECONDS`) que não afeta outras rotas.

## Test Scenarios

### 1. Resultados e roteamento

**Setup:** `beforeAll` cria o app via `createVideosApp`; `beforeEach` chama `resetVideosState`; `createConfirmedUser` cria dois donos de canal (um canal com `name` "Canal Programação"); `seedVideo` insere vídeos `ready` + `published` + `public` com `published_at` e `category_id` definidos.

#### 1.1. titulo-antes-de-canal

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. Semear "Aulas de Programação" (mais antigo) em outro canal e, no canal "Canal Programação", um vídeo mais recente cujo título não contém o termo
  2. GET /videos/search?q=programacao sem `Authorization`
    - expect: status `200` com shape `PublicVideoPageDto` (`items`, `next_cursor`)
    - expect: "Aulas de Programação" aparece antes do vídeo que casou só pelo canal

#### 1.2. search-nao-cai-em-videos-id

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. GET /videos/search?q=ab com o banco sem vídeos
    - expect: status `200` com `items: []` e `next_cursor: null` (não `404 VIDEO_NOT_FOUND`)

### 2. Validação de entrada

**Setup:** mesmo do grupo 1.

#### 2.1. q-fora-dos-limites

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. GET /videos/search?q=a
    - expect: status `400` com `error: "VALIDATION_ERROR"`
  2. GET /videos/search?q=<101 caracteres>
    - expect: status `400` com `error: "VALIDATION_ERROR"`
  3. GET /videos/search?q=%20%20%20
    - expect: status `400` com `error: "VALIDATION_ERROR"`
  4. GET /videos/search sem `q`
    - expect: status `400` com `error: "VALIDATION_ERROR"`

#### 2.2. categoria-desconhecida-e-cursor-do-catalogo

**Covers AC:** #4, #5
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. GET /videos/search?q=ab&category=nao-existe
    - expect: status `404` com `error: "CATEGORY_NOT_FOUND"`
  2. Semear 3 vídeos elegíveis; GET /videos?limit=1 e guardar `next_cursor`
  3. GET /videos/search?q=ab&cursor=<next_cursor do catálogo>
    - expect: status `400` com `error: "VALIDATION_ERROR"`

### 3. Limite por IP

**Setup:** suíte própria: `beforeAll` cria o app via `createVideosApp({ SEARCH_RATE_LIMIT: '2', SEARCH_RATE_TTL_SECONDS: '60' })`; `beforeEach` chama `resetVideosState`; todas as requisições enviam o mesmo `X-Forwarded-For`.

#### 3.1. limite-proprio-da-busca

**Covers AC:** #6
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. GET /videos/search?q=ab duas vezes
    - expect: ambas retornam `200`
  2. GET /videos/search?q=ab pela terceira vez
    - expect: status `429`
  3. GET /videos do mesmo IP
    - expect: status `200`
  4. POST /auth/login do mesmo IP com credenciais inválidas
    - expect: status `401` (não `429`)
