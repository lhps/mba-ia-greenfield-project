---
subproject: frontend
runner: playwright
scope: phase-06-social-interactions-frontend
si: SI-06.13c
target_file: tests/watch-comments.e2e-spec.ts
---

# Página de visualização do vídeo — seção de comentários — Test Plan

## Application Overview

Na rota `/watch/[publicId]`, a primeira página de comentários raiz (mais recentes primeiro) é lida server-side dentro de um boundary `<Suspense>` com skeleton. A partir daí, Client Components cuidam do resto. "Show more comments" chama `GET /api/videos/[id]/comments?cursor=`. "N replies" carrega as respostas uma única vez via `GET /api/comments/[id]/replies`. O formulário publica raízes e respostas em `POST /api/videos/[id]/comments` e só insere o item após o `201`, somando 1 ao cabeçalho "N Comments". Delete passa por um diálogo de confirmação e chama `DELETE /api/comments/[id]`: o item some, ou vira "Comment deleted" quando tem respostas. O corpo é validado no cliente (1–2000 caracteres após trim). Um 429 do throttle mostra "You're commenting too fast — try again in a moment." e mantém o texto digitado. Visitantes anônimos veem "Sign in to comment" no lugar do campo.

## Test Scenarios

### 1. Exibir, publicar, responder e excluir comentários do vídeo

**Setup:** `next-frontend/tests/fixtures.ts` (MSW network fixture auto-applied; server-side upstream faked via `instrumentation.ts`, no browser `page.route()` of `/api/**`). Fixtures reservadas exigidas de SI-06.2 em `mocks/handlers/comments.ts`:
- Vídeo `othervideo1`, do canal `other_channel`, com `comment_count: 4256`.
- A primeira página de raízes tem `next_cursor` preenchido; a segunda página tem `next_cursor: null`.
- Uma raiz de outro autor com `reply_count: 2`.
- Uma raiz do usuário logado sem respostas.
- Uma raiz do usuário logado com `reply_count: 1`. Seu `DELETE` responde `204` e a próxima leitura a devolve como apagada.
- Um `POST` com `body: "rate-limit-trigger"` responde `429` sem `error`.

#### 1.1. publicar-comentario-apos-201

**Covers AC:** #1
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário faz login e navega para `/watch/othervideo1`
    - expect: o cabeçalho mostra "4,256 Comments" e o rótulo estático "Sort by: Latest"
  2. Usuário foca o campo "Add a comment", digita "Great video" e clica em "Comment"
    - expect: a requisição `POST /api/videos/othervideo1/comments` responde `201`
    - expect: o comentário "Great video" aparece no topo da lista com o autor "@pixel_point"
    - expect: o cabeçalho passa a "4,257 Comments" e o campo fica vazio

#### 1.2. throttle-mantem-texto

**Covers AC:** #2
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário logado em `/watch/othervideo1` digita "rate-limit-trigger" no campo e clica em "Comment"
    - expect: a requisição `POST /api/videos/othervideo1/comments` responde `429`
    - expect: a mensagem "You're commenting too fast — try again in a moment." aparece sob o formulário
    - expect: o campo continua com "rate-limit-trigger" e o cabeçalho continua "4,256 Comments"

#### 1.3. show-more-e-respostas

**Covers AC:** #3
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Visitante navega para `/watch/othervideo1` e conta as raízes exibidas
    - expect: o botão "Show more comments" é exibido
  2. Visitante clica em "Show more comments"
    - expect: a requisição `GET /api/videos/othervideo1/comments?cursor=…` responde `200` e as novas raízes são acrescentadas abaixo das existentes
    - expect: o botão "Show more comments" some (segunda página sem `next_cursor`)
  3. Visitante clica em "2 replies" sob a raiz com respostas
    - expect: o toggle passa a `aria-expanded="true"` e as 2 respostas aparecem sob a raiz
    - expect: exatamente uma requisição `GET /api/comments/{id}/replies` é disparada
  4. Visitante clica no toggle de novo e depois mais uma vez
    - expect: as respostas são recolhidas (`aria-expanded="false"`) e reexibidas sem nova requisição de respostas

#### 1.4. autor-exclui-comentario

**Covers AC:** #4
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário logado em `/watch/othervideo1` clica em "Delete" na própria raiz sem respostas
    - expect: um diálogo de confirmação abre com o foco dentro dele
  2. Usuário confirma a exclusão
    - expect: a requisição `DELETE /api/comments/{id}` responde `204`
    - expect: o comentário some da lista e o cabeçalho diminui em 1
  3. Usuário clica em "Delete" na própria raiz com resposta e confirma
    - expect: a raiz passa a mostrar "Comment deleted", sem ações, e o toggle "1 reply" continua disponível
  4. Usuário observa as raízes de outros autores
    - expect: nenhum botão "Delete" é exibido nelas

#### 1.5. anonimo-sign-in-to-comment

**Covers AC:** #5
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Visitante anônimo navega para `/watch/othervideo1`
    - expect: no lugar do campo de comentário aparecem um avatar genérico e o link "Sign in to comment"
  2. Visitante clica em "Sign in to comment"
    - expect: a URL passa a ser `/login?next=/watch/othervideo1`

#### 1.6. validacao-tamanho-do-corpo

**Covers AC:** #6
**Source:** auto
**Last sync:** 2026-12-04T16:10:07Z

**Steps:**
  1. Usuário logado em `/watch/othervideo1` foca o campo "Add a comment"
    - expect: os botões "Cancel" e "Comment" aparecem e "Comment" está desabilitado
  2. Usuário digita apenas espaços
    - expect: "Comment" continua desabilitado
  3. Usuário preenche o campo com 2.001 caracteres
    - expect: "Comment" fica desabilitado e um contador de caracteres perto do limite é exibido
  4. Usuário apaga até restarem 2.000 caracteres
    - expect: "Comment" fica habilitado
