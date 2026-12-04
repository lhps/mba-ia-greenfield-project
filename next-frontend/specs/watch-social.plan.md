---
subproject: frontend
runner: playwright
scope: phase-06-social-interactions-frontend
si: SI-06.13b
target_file: tests/watch-social.e2e-spec.ts
---

# Página de visualização do vídeo — reações e inscrição — Test Plan

## Application Overview

Na rota `/watch/[publicId]` (async Server Component da Fase 05), o detalhe do vídeo passa a trazer os campos sociais (`like_count`, `my_reaction`, `channel.subscriber_count`, `channel.is_subscribed`). O grupo like/dislike e o botão Subscribe são Client Components semeados por esses valores e usam um toggle otimista (`useOptimistic` dentro de `startTransition`): o estado muda na hora, a requisição vai ao BFF (`PUT/DELETE /api/videos/[id]/reaction`, `PUT/DELETE /api/channels/[nickname]/subscription`), e o valor devolvido pelo servidor substitui o otimista; um erro reverte e mostra mensagem inline. Visitantes anônimos veem os controles como links para `/login?next=/watch/{publicId}`; o dono do canal não vê Subscribe; um vídeo com `processing_status` diferente de `ready` não renderiza o grupo like/dislike.

## Test Scenarios

### 1. Curtir/descurtir o vídeo e inscrever-se ou cancelar inscrição no canal do vídeo

**Setup:** `next-frontend/tests/fixtures.ts` (MSW network fixture auto-applied; server-side upstream faked via `instrumentation.ts`, no browser `page.route()` of `/api/**`). Fixtures reservadas exigidas de SI-06.2 em `mocks/handlers/videos.ts` / `channels.ts`: `othervideo1` → vídeo `ready` publicado do canal `other_channel` (não pertence ao usuário logado; `is_subscribed: false`, `subscriber_count: 9880`, `like_count: 1200`, `my_reaction: null`); `missingchan` → vídeo `ready` publicado do canal `missing-channel` (`PUT/DELETE /channels/missing-channel/subscription` → `404 CHANNEL_NOT_FOUND`); `processing0` (Fase 05) → rascunho do dono em processamento. Login padrão → sessão com `channelSlug: "pixel_point"`.

#### 1.1. curtir-video-logado

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário faz login em `/login?next=/watch/othervideo1` com credenciais válidas
    - expect: após o login a URL passa a ser `/watch/othervideo1`
    - expect: o botão "Like" mostra "1.2K" e tem `aria-pressed="false"`
  2. Usuário clica em "Like"
    - expect: "Like" passa a `aria-pressed="true"` imediatamente
    - expect: a requisição `PUT /api/videos/othervideo1/reaction` responde `200`
    - expect: o contador exibido é o `like_count` devolvido pelo servidor
  3. Usuário clica em "Dislike"
    - expect: "Dislike" passa a `aria-pressed="true"` e "Like" volta a `aria-pressed="false"`
  4. Usuário clica em "Dislike" de novo
    - expect: a requisição `DELETE /api/videos/othervideo1/reaction` responde `200` e nenhum dos dois botões fica pressionado

#### 1.2. inscrever-otimista-e-reverter-em-erro

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário logado navega para `/watch/othervideo1`
    - expect: o botão "Subscribe" é exibido ao lado de "9.88K subscribers"
  2. Usuário clica em "Subscribe"
    - expect: o botão passa a "Subscribed" e a contagem passa a "9.88K subscribers" com o valor +1 refletido antes da resposta (texto final igual ao `subscriber_count` devolvido)
    - expect: a requisição `PUT /api/channels/other_channel/subscription` responde `200`
  3. Usuário clica em "Subscribed"
    - expect: a requisição `DELETE /api/channels/other_channel/subscription` responde `200` e o botão volta a "Subscribe"
  4. Usuário navega para `/watch/missingchan` e clica em "Subscribe"
    - expect: a requisição `PUT /api/channels/missing-channel/subscription` responde `404`
    - expect: o botão volta a "Subscribe", a contagem volta ao valor original e uma mensagem inline aparece ao lado do controle

#### 1.3. anonimo-redirecionado-para-login

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Visitante anônimo (sem cookie de sessão) navega para `/watch/othervideo1`
    - expect: os controles "Like", "Dislike" e "Subscribe" são exibidos
  2. Visitante clica em "Like"
    - expect: a URL passa a ser `/login?next=/watch/othervideo1`
    - expect: nenhuma requisição `PUT /api/videos/othervideo1/reaction` é disparada
  3. Visitante volta para `/watch/othervideo1` e clica em "Subscribe"
    - expect: a URL passa a ser `/login?next=/watch/othervideo1`

#### 1.4. dono-nao-ve-subscribe

**Covers AC:** #4
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário logado como dono (`channelSlug: "pixel_point"`) navega para `/watch/abcDEF12345` (vídeo do canal `pixel_point`)
    - expect: nenhum botão "Subscribe"/"Subscribed" é renderizado
    - expect: o texto "{N} subscribers" continua visível sob o nome do canal

#### 1.5. video-nao-pronto-sem-reacoes

**Covers AC:** #5
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário logado como dono navega para `/watch/processing0`
    - expect: a área do player mostra "Processing…"
    - expect: nenhum botão "Like" nem "Dislike" é renderizado
    - expect: nenhuma requisição para `/api/videos/processing0/reaction` é disparada
