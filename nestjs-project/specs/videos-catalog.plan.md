---
subproject: backend
runner: jest+supertest
scope: phase-07-home-search
si: SI-07.3
target_file: test/videos-catalog.e2e-spec.ts
---

# GET /videos — Home Catalog Test Plan

## Application Overview

`GET /videos` alimenta o grid da home: lista, sem login, todos os vídeos publicados, públicos e prontos de todos os canais, mais novos primeiro (`published_at` desc, `public_id` como desempate), com paginação keyset herdada (`cursor` / `next_cursor`, `limit` 1–50, default 24) e filtro opcional por slug de categoria (`category`). Um slug desconhecido retorna `404 CATEGORY_NOT_FOUND` em vez de página vazia. A rota não é limitada pelo throttler global.

## Test Scenarios

### 1. Catálogo e paginação

**Setup:** `beforeAll` cria o app via `createVideosApp`; `beforeEach` chama `resetVideosState`; `createConfirmedUser` cria dois donos de canal; `seedVideo` insere vídeos `ready` + `published` + `public` com `published_at` distintos e `category_id` de categorias semeadas (`musica`, `jogos`) nos dois canais.

#### 1.1. lista-todos-os-canais-mais-novos-primeiro

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. Semear 25 vídeos elegíveis distribuídos entre os dois canais
  2. GET /videos sem `Authorization`
    - expect: status `200`
    - expect: `items` com 24 cards (`public_id`, `title`, `thumbnail_url`, `duration_seconds`, `published_at`, `view_count`, `channel.nickname`, `channel.name`)
    - expect: `items` contém vídeos dos dois canais, ordenados por `published_at` desc
    - expect: `next_cursor` é uma string não nula

#### 1.2. cursor-percorre-sem-repetir-nem-pular

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. Semear 5 vídeos elegíveis, dois deles com o mesmo `published_at`
  2. GET /videos?limit=2, seguir `next_cursor` em GET /videos?limit=2&cursor=<next_cursor> até `next_cursor` ser `null`
    - expect: a união dos `public_id` das páginas tem os 5 vídeos, cada um exatamente uma vez, na ordem `published_at` desc, `public_id` desc
    - expect: a última página traz `next_cursor: null`

### 2. Filtro por categoria

**Setup:** mesmo do grupo 1.

#### 2.1. filtra-por-slug-de-categoria

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. Semear vídeos elegíveis nas categorias `musica` e `jogos`
  2. GET /videos?category=musica
    - expect: status `200`
    - expect: `items` contém apenas os vídeos da categoria Música

#### 2.2. slug-desconhecido-e-entrada-invalida

**Covers AC:** #4, #5
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. GET /videos?category=nao-existe
    - expect: status `404` com `error: "CATEGORY_NOT_FOUND"`
  2. GET /videos?cursor=abc
    - expect: status `400` com `error: "VALIDATION_ERROR"`
  3. GET /videos?limit=51
    - expect: status `400` com `error: "VALIDATION_ERROR"`
  4. GET /videos?category=
    - expect: status `400` com `error: "VALIDATION_ERROR"`

### 3. Elegibilidade e limite

**Setup:** mesmo do grupo 1.

#### 3.1. inelegiveis-excluidos-e-sem-throttle

**Covers AC:** #6, #7
**Source:** auto
**Last sync:** 2026-12-28T23:15:31Z

**Steps:**
  1. Semear no canal do dono um vídeo elegível, um `draft`, um `published` + `unlisted` e um `published` + `public` com `processing_status` `processing`
  2. GET /videos com o token do dono
    - expect: status `200`
    - expect: `items` contém apenas o vídeo elegível
  3. Fazer 15 requisições GET /videos seguidas sem `Authorization`
    - expect: todas retornam `200`, nenhuma `429`
