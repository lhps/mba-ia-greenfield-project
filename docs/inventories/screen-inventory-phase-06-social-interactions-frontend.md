# phase-06-social-interactions-frontend — Screen Inventory

> **Phase:** Fase 06 — Interações Sociais (Likes, Comentários, Inscrições) — frontend slice
> **Status:** Validated
> **Date:** 2026-12-03
> **Screens in scope:** 2

---

## Screen: Página de visualização do vídeo — interações sociais

**Route:** `/watch/[publicId]`
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=152-2219 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:152:2219`)
**Purpose (from project-plan.md):** "Interface completa de comentários, likes e inscrições"

### Component inventory

| Component (Figma node) | Type | In DS? | Reuse? | Notes |
|---|---|---|---|---|
| Subscriber count "9.88K subscribers" (152:2454) | Presentational | ✗ | new | Texto Inter/Body/MD `muted-foreground` dentro de "author info column" (152:2448). Agora recebe `VideoDetail.channel.subscriber_count` via props (formatar com `formatCompactCount` de `lib/format.ts` + " subscribers"). Não faz I/O próprio; o valor exibido é atualizado pelo toggle do Subscribe (TD-01). Hospedado em `components/video/video-info.tsx` |
| Button "Subscribe" (156:3972) | Server-connected | ✓ | `components/ui/button.tsx` | Instância de Button (variante filled, `bg-primary`, rounded-full, label "Subscribe"). Alterna inscrever/cancelar inscrição no canal; estado inicial de `is_subscribed` embutido no detalhe do vídeo. Figma só desenha o estado "não inscrito" — o estado "Subscribed" (variante secondary) deve ser derivado do mesmo Button. Wrapper proposto: `components/social/subscribe-button.tsx (new)`. Toggle otimista (TD-01); anônimo → `/login?next=<page>` (TD-03) |
| like action (152:2461) | Server-connected | ✗ | `components/social/reaction-buttons.tsx (new)` | Grupo segmentado (pill) like + dislike, `bg-secondary` + `border`, rounded-l/rounded-r-full. Composite novo que encapsula o estado `my_reaction` (set/clear idempotente) e o `like_count` retornado; reutilizável no vídeo e no comentário (variante de tamanho). Hospedado no "video actions row" (152:2460) |
| like counter (152:2462) | Server-connected | ✗ | new | thumb_up (165:2388) 24px + "1.2K" (152:2468, Inter/Body/LG) + divider (152:2469). Mostra `like_count` (`formatCompactCount`) e realça quando `my_reaction = like`. Figma não desenha estado ativo/pressionado — derivar (ícone preenchido ou cor). Toggle otimista (TD-01); anônimo → login (TD-03) |
| dislike button (152:2470) | Server-connected | ✗ | new | thumb_down (165:2384) 24px, sem contador — coerente com o backend (contagem de dislikes não é pública). Realça quando `my_reaction = dislike`. Toggle otimista (TD-01); anônimo → login (TD-03) |
| thumb_up icon (165:2388, 165:2380) | Presentational | ✗ | `components/icons/thumb-up-icon.tsx (new)` | Ícone Material "thumb_up" (componente Figma 165:2362); usado em 24px (vídeo) e 16px (comentário) |
| thumb_down icon (165:2384, 165:2379) | Presentational | ✗ | `components/icons/thumb-down-icon.tsx (new)` | Ícone Material "thumb_down" (componente Figma 165:2350); 24px e 16px |
| Comments header (2732:2116) | Presentational | ✗ | new | "4,256 Comments" (158:3836, Inter/Heading/H2) + comments sort. Contagem vem de `VideoDetail.comment_count` já carregado pela página; não faz I/O próprio. Formato numérico com separador de milhar (≠ compacto) — ver Observations |
| comments sort (158:3856) | Presentational | ✗ | new | Rótulo estático "Sort by: Latest", sem interação (decisão do usuário 2026-12-03 — backend só ordena raízes newest-first). Reclassificado de Local-interactive (Fase 05). Filter list (158:3848) + "Sort by: Latest" (158:3847). Nenhuma ordenação alternativa existe no contrato, logo não pode virar Server-connected |
| Filter list icon (158:3848) | Presentational | ✗ | `components/icons/filter-list-icon.tsx (new)` | Ícone 16px do comments sort |
| Comment input row (158:3857) | Server-connected | ✗ | new | avatar placeholder (158:3858) + Comment input (158:3860) com placeholder "Add a comment...". Form que publica comentário raiz (1–2000 chars, validação local + submit no servidor → Server-connected). Escrita confirmada pelo servidor, sem otimismo (TD-01); 429 por throttle precisa de feedback. Figma não desenha botões Cancel/Comment, contador de caracteres nem estado de foco/erro. Composite proposto: `components/comments/comment-form.tsx (new)`; anônimo → login (TD-03) |
| Comment input (158:3860) | Local-interactive | ✗ | `components/ui/textarea.tsx (new)` | Campo com apenas borda inferior (`border-input`), Inter/Body/LG. Texto de comentário é multi-linha (até 2000 chars) → textarea via shadcn, estilizado como underline; `components/ui/input.tsx` existe mas é single-line |
| avatar placeholder — input (158:3858) | Presentational | ✓ | `components/ui/avatar.tsx` | Placeholder 40px. Representa o usuário logado; reutilizar Avatar com fallback de iniciais (sem imagem de perfil no contrato) |
| comment (158:3862) | Server-connected | ✗ | new | Item de comentário: avatar + author row + texto + comment actions. Lista carregada do servidor (1ª página SSR + "Show more", TD-02). Composite proposto: `components/comments/comment-item.tsx (new)`; a lista que o contém: `components/comments/comment-list.tsx (new)` |
| avatar placeholder — comment (158:3863) | Presentational | ✓ | `components/ui/avatar.tsx` | see screen: Página de visualização do vídeo — interações sociais (mesmo Avatar 40px de iniciais de 158:3858); a API de comentários retorna nickname/nome do autor, sem imagem |
| comment author (158:3866) | Presentational | ✗ | new | "@DevStudent99", Inter/Body/MD `foreground`. Formato "@" + nickname do autor |
| comment date (158:3867) | Presentational | ✗ | new | "2 weeks ago", Inter/Caption `muted-foreground`. Reusar `formatRelativeDate` de `lib/format.ts` |
| comment text (158:3869) | Presentational | ✗ | new | Inter/Body/MD, quebra de linha livre. Renderizar como texto puro (sem HTML) |
| comment actions (2732:2115) | Presentational | ✗ | new | Linha flex gap 16px que hospeda thumb up, thumb down e Reply |
| thumb up button — comment (158:3871) | Server-connected | ✗ | `components/social/reaction-buttons.tsx (new)` | thumb_up 16px + contador "245" (158:3876, Inter/Caption). Mesmo contrato do vídeo (set/clear idempotente → `like_count` + `my_reaction`); variante sm do composite de reação. Otimista (TD-01); anônimo → login (TD-03). Sem estado ativo desenhado |
| thumb down button — comment (158:3877) | Server-connected | ✗ | `components/social/reaction-buttons.tsx (new)` | thumb_down 16px, sem contador (dislike count não é público). Otimista (TD-01); anônimo → login (TD-03) |
| reply button (158:3882) | Local-interactive | ✗ | new | Botão texto "Reply" (rounded-full, transparente). Apenas abre/fecha um form de resposta inline (reuso do comment form); a publicação é do form. Só deve aparecer em comentários raiz (um nível de resposta). Anônimo → login (TD-03) |

### Verbs of intent

| Verb | Component | Capability (project-plan.md) |
|---|---|---|
| Inscrever-se no canal do vídeo | Button "Subscribe" | "Interface completa de comentários, likes e inscrições" |
| Cancelar inscrição no canal do vídeo | Button "Subscribe" | "Interface completa de comentários, likes e inscrições" |
| Curtir o vídeo ou remover a curtida | like counter (em like action) | "Interface completa de comentários, likes e inscrições" |
| Descurtir o vídeo ou remover a descurtida | dislike button (em like action) | "Interface completa de comentários, likes e inscrições" |
| Publicar comentário no vídeo | Comment input row | "Interface completa de comentários, likes e inscrições" |
| Publicar resposta a um comentário raiz | Comment input row (reusado em modo resposta, aberto por reply button) | "Interface completa de comentários, likes e inscrições" |
| Exibir comentários raiz do vídeo, mais recentes primeiro | comment | "Interface completa de comentários, likes e inscrições" |
| Curtir um comentário ou remover a curtida | thumb up button — comment | "Interface completa de comentários, likes e inscrições" |
| Descurtir um comentário ou remover a descurtida | thumb down button — comment | "Interface completa de comentários, likes e inscrições" |

### Observations

- **Fora deste inventário (Fase 05):** player, título, descrição, Share (158:2697), more_vert (158:2855), TopNav e sidebar de sugestões já foram inventariados na Fase 05 — sem linhas aqui.
- **Não desenhado — a construir com primitivos existentes no mesmo estilo visual** (decisão do usuário 2026-12-03): (a) thread de respostas sob um comentário raiz (um nível, carregada sob demanda por raiz); (b) toggle "N replies" para expandir/recolher respostas (TD-02); (c) controle "Show more comments" para a paginação keyset das raízes (TD-02); (d) ação de excluir o próprio comentário (incluindo o placeholder de soft delete quando o comentário tem respostas). Nenhum deles tem linha na tabela.
- **Sort sem alternativa no backend:** "Sort by: Latest" (158:3856) — o backend só suporta newest-first, então o controle não tem nenhuma opção real a oferecer; resolvido (usuário 2026-12-03): rótulo estático, sem interação.
- **Avatares:** 158:3858 e 158:3863 são placeholders com imagem fixa; a API de comentários só retorna nickname/nome → reutilizar `components/ui/avatar.tsx` com fallback de iniciais (mesmo padrão do Avatar do autor do vídeo, 2409:2276). Para o input, o avatar é o do usuário logado; para anônimos, falta definir o que exibir no lugar do avatar (avatar genérico ou ocultar).
- **Estados não desenhados:** like/dislike ativo (`my_reaction`) em vídeo e comentário, Subscribe no estado "Subscribed", input focado com botões Cancel/Comment, contador/erro de tamanho (1–2000), loading/disabled durante submit, erro 429 (throttle) e lista de comentários vazia — derivar dos tokens existentes (`secondary`, `primary`, `muted-foreground`, `border`).
- **TD-01:** toggles de like/dislike (vídeo e comentário) e Subscribe são otimistas (com rollback); escritas de comentário (criar/responder/excluir) são confirmadas pelo servidor antes de aparecer na lista.
- **TD-02:** 1ª página de comentários raiz renderizada no servidor junto com a página; "Show more" e "N replies" são botões client-side que buscam as páginas seguintes.
- **TD-03:** viewer anônimo que clica em Subscribe, like/dislike (vídeo ou comentário), no input de comentário ou em Reply é enviado para `/login?next=<page>`.
- **Contagens:** subscriber_count, like_count, comment_count, `my_reaction` e `is_subscribed` vêm embutidos no detalhe do vídeo (já carregado pela página) — Subscriber count e Comments header permanecem Presentational. O cabeçalho usa número completo com separador ("4,256 Comments"), enquanto like/subscribers usam formato compacto ("1.2K", "9.88K") — `formatCompactCount` cobre o compacto; o formato completo precisa de um helper novo ou de `Intl.NumberFormat`. Falta decidir se `comment_count` é atualizado localmente depois de publicar/excluir um comentário.
- **Composites novos propostos:** `components/social/reaction-buttons.tsx (new)` (compartilhado por vídeo e comentário, variantes md/sm), `components/social/subscribe-button.tsx (new)`, `components/comments/comment-form.tsx (new)`, `components/comments/comment-item.tsx (new)` e `components/comments/comment-list.tsx (new)`. Não foi identificado um nó de container exclusivo da seção de comentários, por isso não há linha para a lista.

---


## Screen: Área de inscrições (feed dos canais seguidos)

**Route:** `/subscriptions`
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:143:948`) — referência visual (sem frame próprio); lista de canais: SideNav https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-959
**Purpose (from project-plan.md):** "Interface completa de comentários, likes e inscrições"

### Component inventory

| Component (Figma node) | Type | In DS? | Reuse? | Notes |
|---|---|---|---|---|
| Main content (2724:2139) | Presentational | ✗ | new | Wrapper de layout em coluna (gap 24px, `pb-24`): faixa de canais + grid + indicador de carregamento. Reaproveitado da Home "Catalog Show" como referência visual |
| Subscribed channels list (I152:1588;62:1669) | Server-connected | ✗ | `components/subscriptions/subscribed-channels.tsx (new)` | Padrão extraído da seção "Subscriptions" da SideNav (152:1588), usado como faixa/lista no topo da página. Exibe os canais que o usuário segue (nickname, name), paginação keyset no backend. Figma mostra 6 linhas, sem "mostrar mais" desenhado |
| Section heading "Subscriptions" (I152:1588;62:1671) | Presentational | ✗ | new | `<h2>` puro-DOM; Inter/Heading/H3 (18px/600/28px). Cor `#0f0f0f` hex, fora de tokens (equivale a `--foreground`) |
| Channel row (I152:1588;62:1673) | Local-interactive | ✗ | new | Linha avatar 26px + nome (Inter/Body/LG), h-38px, rounded-8px; vira `<Link>` para `/channels/[nickname]` — rota sem página no frontend (ver Observations). Demais linhas (I152:1588;62:1677, :1681, :1685, :1689, :1693): mesma estrutura |
| Avatar (I152:1588;62:1675) | Presentational | ✓ | `components/ui/avatar.tsx` | see screen: Página de visualização do vídeo — interações sociais (mesmo Avatar de iniciais). Avatar de iniciais (backend não retorna imagem do canal); Figma usa foto 26×26 (Ellipse). Tamanho 26px não corresponde a um tamanho Figma padrão do Avatar (sm/md/lg/xl/2xl) — ver Observations |
| Divider (I152:1588;62:1697) | Presentational | ✗ | new | Linha separadora ao fim da lista; `<hr>`/borda simples |
| TabMenu (143:1150) | Local-interactive | ✗ | new | **Fora do escopo deste slice** — chips de categoria ("All / Gaming / Music / …") sem suporte no contrato do feed de inscrições (sem filtro por categoria). Mesmo tratamento do TabMenu 156:3978 da Fase 05 (não implementar) |
| Subscription feed grid (149:710) | Server-connected | ✗ | `components/subscriptions/subscription-feed.tsx (new)` | Grid flex-wrap (gap 40px vertical / 24px horizontal, px-24) de VideoCards dos canais seguidos, mais recentes primeiro; carrega páginas seguintes via keyset ("Show more" — TD-02/TD-04). Figma mostra 8 cards (2×4) |
| VideoCard (149:650) | Local-interactive | ✓ | `components/video/video-card.tsx` | Variante "default" (vertical, com avatar do canal 40px) do VideoCard Figma (143:2505) — o componente existente implementa só a variante "list" (horizontal); **adicionar variante grid ao mesmo componente**. Navega para `/watch/[publicId]` via `<Link>`; dados (PublicVideoDto) recebidos do grid. Inclui: thumbnail 16px radius (I149:650;143:2507), avatar do canal (I149:650;143:2512), título 2 linhas (I149:650;143:2515), nome do canal (I149:650;143:2518), meta "212K views • 2 hours ago" (I149:650;143:2523) |
| VideoCard (149:670, 149:711, 149:731, 152:1419, 152:1439, 152:1459, 152:1479) | Local-interactive | ✓ | `components/video/video-card.tsx` | see screen: Área de inscrições (feed dos canais seguidos) — mesma variante de 149:650 |
| Channel avatar no VideoCard (I149:650;143:2512) | Presentational | ✓ | `components/ui/avatar.tsx` | Avatar 40px (md) de iniciais; PublicVideoDto não traz imagem do canal |
| Verified badge (I149:650;143:2519) | Presentational | ✗ | new | Ícone check 14px ao lado do nome do canal. Nenhuma capability cobre verificação de canal — não implementar (mesmo tratamento da Fase 05) |
| ProgressCircular (149:1185) | Presentational | ✗ | `components/ui/spinner.tsx (new)` | Spinner do Figma (indicador Material 3) usado como estado de carregamento do Button "Show more" (`components/ui/button.tsx`) enquanto a próxima página do feed carrega (decisão do usuário 2026-12-03); sem scroll infinito. Nenhum spinner no DS — adicionar via shadcn |

### Verbs of intent

| Verb | Component | Capability (project-plan.md) |
|---|---|---|
| Exibir lista dos canais em que o usuário está inscrito | Subscribed channels list | "Interface completa de comentários, likes e inscrições" |
| Exibir feed de vídeos dos canais seguidos, mais recentes primeiro | Subscription feed grid | "Interface completa de comentários, likes e inscrições" |
| Carregar mais vídeos do feed de inscrições | Subscription feed grid | "Interface completa de comentários, likes e inscrições" |

### Observations

- **Sem frame dedicado no Figma** (decisão do usuário 2026-12-03): grid e indicador de carregamento vêm do "Main content" (2724:2139) da Home "Catalog Show" (143:948); a lista de canais vem da seção "Subscriptions" da SideNav (152:1588, dentro de 150:959). Layout final da página (posição da faixa de canais acima do grid, título da página, espaçamentos entre as duas áreas) não está desenhado — derivar dos tokens existentes.
- TopNav (147:563) e SideNav (152:1499 / 152:1588) são o shell da aplicação — fora deste slice; o link "Subscriptions" da SideNav (I152:1588;62:1630) e sua navegação para `/subscriptions` pertencem ao shell.
- Rota `/subscriptions` depende de TD-04 (pendente): página renderizada no servidor com guard em nível de página (anônimo → `/login?next=/subscriptions`). Paginação do feed por botão "Show more" depende de TD-02/TD-04 (pendentes).
- **Paginação do feed:** o Figma mostra um `ProgressCircular` (149:1185) abaixo do grid (scroll infinito); resolvido (usuário 2026-12-03): Button "Show more" (`components/ui/button.tsx`, não desenhado) com o spinner como estado de carregamento — alinhado a TD-02/TD-04.
- A lista de canais inscritos também é paginada (keyset) no backend, mas o Figma não desenha "mostrar mais"/"ver todos" para ela (só 6 linhas fixas). Decidir se a página mostra a primeira página apenas ou inclui um controle de mais canais.
- **Estado vazio não desenhado:** usuário sem inscrições (lista de canais e feed vazios) e usuário com inscrições cujos canais não têm vídeos publicados — nenhum frame no Figma; precisa de mensagem/empty state definido no slice.
- Linhas de canal apontam para `/channels/[nickname]`, rota sem página no frontend (página pública do canal fora do escopo deste slice) — o link levará a 404 até ela existir.
- Avatares de canal: backend não retorna imagem; tanto a lista (26px no Figma) quanto o VideoCard (40px) usam o avatar de iniciais de `components/ui/avatar.tsx`. 26px não bate com os tamanhos padrão do Avatar Figma — usar o tamanho `sm` mais próximo.
- VideoCard: o `components/video/video-card.tsx` atual é a variante "list" (horizontal, sem avatar, com duration badge). O grid usa a variante "default" vertical com avatar do canal e nome do canal — campos que a variante atual não recebe; a variante grid deve ser adicionada ao mesmo componente. A variante grid do Figma **não mostra duration badge** sobre a thumbnail (visível apenas na variante list da Fase 05) — decidir se o badge é mantido por consistência.
- Textos do VideoCard no Figma ("212K views • 2 hours ago") seguem o mesmo formato da Fase 05 (meta formatado pelo chamador); cores do nome do canal usam `--muted-foreground`.
- TabMenu (143:1150) inclui um chip "Figma" com gradiente hard-coded (`#272727`) e seta de overflow (I143:1150;67:269) — irrelevantes, pois o TabMenu está fora do escopo.

---


## Reconciliation summary

| Capability (project-plan.md) | Covered by | Screens |
|---|---|---|
| "Interface completa de comentários, likes e inscrições" | Button "Subscribe", like counter + dislike button (like action), Comment input row (comentário e resposta), comment (lista), thumb up/down — comment; Subscribed channels list, Subscription feed grid | /watch/[publicId], /subscriptions |

## Open questions

- **Peças de comentário não desenhadas** (Página de visualização do vídeo): thread de respostas (um nível, carregada sob demanda), toggle "N replies", controle "Show more comments" e ação de excluir o próprio comentário (com placeholder de soft delete quando há respostas). Construir com primitivos existentes no mesmo estilo visual (decisão do usuário 2026-12-03) — definir aparência/posição no plano.
- **Estados não desenhados** (ambas as telas): like/dislike ativo (`my_reaction`) em vídeo e comentário, Subscribe no estado "Subscribed", comment form focado com botões Cancel/Comment, contador/erro de 1–2000 caracteres, loading/disabled durante submit, feedback de 429 (throttle), lista de comentários vazia, `/subscriptions` sem inscrições e feed vazio.
- **Avatar do comment form para anônimo:** avatar genérico ou ocultar a linha de input (TD-03 envia o clique para `/login?next=`).
- **`comment_count` no cabeçalho após publicar/excluir:** atualizar localmente ou manter o valor do carregamento da página. Formato do cabeçalho é número completo ("4,256 Comments"), não compacto — helper novo ou `Intl.NumberFormat`.
- **Lista de canais inscritos paginada no backend**, mas o Figma mostra só 6 linhas fixas: exibir apenas a primeira página ou incluir um controle "mostrar mais canais"?
- **VideoCard grid:** adicionar a variante vertical (avatar + nome do canal) ao `components/video/video-card.tsx` existente; manter ou não o duration badge (ausente na variante grid do Figma).
- **Links para `/channels/[nickname]`** (lista de canais em /subscriptions e autor do vídeo) apontam para rota sem página — página pública do canal pertence a um futuro slice frontend da Fase 04 (fora do escopo, decisão do usuário 2026-12-03).
- **Acesso a `/subscriptions`:** não há shell de navegação (TopNav/SideNav) no frontend; o link "Subscriptions" da SideNav fica fora deste slice. Definir como o usuário chega à página nesta entrega.
