# phase-07-home-search-frontend — Screen Inventory

> **Phase:** Fase 07 — Página Inicial, Busca e Finalização — frontend slice
> **Status:** Validated
> **Date:** 2026-12-28
> **Screens in scope:** 3

---

## Screen: Página inicial (grid + filtro por categoria)

**Route:** `/`
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=143-948 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:143:948`)
**Purpose (from project-plan.md):** "Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)"

### Component inventory

| Component (Figma node) | Type | In DS? | Reuse? | Notes |
|---|---|---|---|---|
| Main content (2724:2139) | Presentational | ✗ | new | Wrapper de layout em coluna (`flex-col`, gap 24px, `pb-24`, `items-center`): TabMenu + grid + indicador de carregamento. Mesmo wrapper usado como referência visual em `/subscriptions` (Fase 06) e, sem o TabMenu, em `/search` |
| TabMenu (143:1150) | Server-connected | ✗ | `components/home/category-chips.tsx (new)` | Faixa horizontal de chips de categoria (px-24, py-14, gap 14px, borda inferior `--border`). Descrição do componente no Figma (67:231): "Used as the home-feed category filter (All / Music / Gaming / etc)". Reclassificado em relação à Fase 06 (lá era Local-interactive e fora do escopo): os rótulos vêm do servidor (lista de categorias) e cada chip troca a listagem do grid. Pela recomendação pendente TD-06, cada chip é um link `/?category=<slug>` e "All" = `/` |
| Chip ativo "All" (I143:1150;67:233) | Local-interactive | ✗ | new | Pill de 36px de altura, radius 8px, px-12; ativo = fundo `--foreground` e texto `--background` (Inter/Body/LG 16/24). Vira um `<Link href="/">` com `aria-current` quando não há categoria selecionada. Nenhum chip/badge no DS atual. O estado ativo de qualquer chip vem do `category` da URL |
| Chip inativo de categoria (I143:1150;67:236, :239, :242, :245, :248, :251, :254, :257, :260, :263) | Local-interactive | ✗ | new | Mesmo pill com fundo `--secondary` e texto `--foreground`. Cada chip vira um `<Link href="/?category=<slug>">`; rótulo e slug vêm da lista de categorias. Os rótulos do Figma (Gaming, Music, Live, Mixes, Programming, Podcasts, News, Sports, Recently uploaded, Watched) são amostras (ver Observations) |
| Chip "Figma" com gradiente (I143:1150;67:266) | Presentational | ✗ | new | Último chip, com gradiente fixo `#272727` → transparente e texto em `bg-clip-text`. Não é uma categoria: é a sugestão visual de que há mais chips (fade de overflow). Implementar como máscara/fade na borda direita da faixa, nunca como chip |
| Seta de overflow (I143:1150;67:269 / weui:arrow-outlined I143:1150;67:270) | Local-interactive | ✗ | new | Botão de 28×33 com drop-shadow, posicionado em absoluto (`left: 1285px`), que rola a faixa de chips para a direita. Não faz I/O. Sem estado de seta à esquerda desenhado (ver Observations) |
| Video grid (149:710) | Server-connected | ✗ | `components/home/home-feed.tsx (new)` | Wrapper de dados da Home: vídeos públicos mais recentes primeiro, filtrados pela categoria da URL quando há uma. Carrega as páginas seguintes por cursor (scroll infinito com sentinela, TD-05/TD-07 pendentes) e renderiza o layout compartilhado `components/video/video-grid.tsx (new)` (decisão do usuário 2026-12-29: grid compartilhado + um wrapper por página). Figma mostra 8 cards (2×4). A lógica de cursor/append reaproveita `components/subscriptions/use-load-more.ts` (hook compartilhado, TD-07) |
| Video grid layout (149:710) | Presentational | ✗ | `components/video/video-grid.tsx (new)` | Layout compartilhado por Home e Busca (decisão do usuário 2026-12-29): flex-wrap (gap 40px vertical / 24px horizontal, px-24), cards de 240–360px; recebe a lista de vídeos e renderiza `VideoCard variant="grid"`. Sem I/O próprio. Candidato a ser reaproveitado por `components/subscriptions/subscription-feed.tsx` |
| VideoCard (149:650) | Local-interactive | ✓ | `components/video/video-card.tsx` | `variant="grid"` já implementado (Fase 06). Navega para `/watch/[publicId]` via `<Link>`; recebe os dados do grid. Inclui thumbnail radius 16px (I149:650;143:2507), avatar do canal (I149:650;143:2512), título em 2 linhas (I149:650;143:2515), nome do canal (I149:650;143:2518) e meta "212K views • 2 hours ago" (I149:650;143:2523). Card: largura 266px (min 240, max 360), thumbnail com aspect 421.6875/239 |
| VideoCard (149:670, 149:711, 149:731, 152:1419, 152:1439, 152:1459, 152:1479) | Local-interactive | ✓ | `components/video/video-card.tsx` | see screen: Página inicial (grid + filtro por categoria). Mesma variante grid de 149:650 |
| Channel avatar no VideoCard (I149:650;143:2512) | Presentational | ✓ | `components/ui/avatar.tsx` | Avatar de iniciais de 40px (md). O DTO público não traz imagem do canal; o Figma usa foto |
| Verified badge (I149:650;143:2519) | Presentational | ✗ | new | Ícone de check de 14px ao lado do nome do canal. Nenhuma capability cobre verificação de canal: não implementar (mesmo tratamento das Fases 05/06) |
| ProgressCircular (149:1185) | Presentational | ✓ | `components/ui/spinner.tsx` | Indicador de 40px abaixo do grid. Aqui representa o carregamento automático da próxima página quando a sentinela entra na viewport (scroll infinito, backend TD-06). Ao contrário da Fase 06, não é o estado de carregamento de um botão |

### Verbs of intent

| Verb | Component | Capability (project-plan.md) |
|---|---|---|
| Exibir grid dos vídeos públicos mais recentes | Video grid | "Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)" |
| Exibir as categorias disponíveis como filtros da home | TabMenu | "Filtro de vídeos por categoria na home" |
| Filtrar os vídeos da home pela categoria selecionada | TabMenu | "Filtro de vídeos por categoria na home" |
| Exibir os vídeos da categoria selecionada no grid | Video grid | "Filtro de vídeos por categoria na home" |
| Carregar automaticamente mais vídeos ao chegar ao fim do grid | Video grid | "Paginação ou scroll infinito nas listagens de vídeos" |

### Observations

- TopNav (147:563) e SideNav (152:1499) pertencem à seção "Shell de navegação" e não foram inventariados aqui.
- **Rótulos de categoria do Figma são amostras:** Gaming, Music, Live, Mixes, Programming, Podcasts, News, Sports, "Recently uploaded", "Watched" e "Figma" não são as categorias do seed. O seed do backend tem os slugs em PT: `educacao`, `entretenimento`, `esportes`, `humor`, `jogos`, `musica`, `noticias`, `outros`, `tecnologia`, `viagens`. "Live", "Mixes", "Recently uploaded" e "Watched" nem são categorias: são filtros de outra natureza, sem suporte no backend. Os chips devem vir da lista de categorias do servidor, com "All" fixo no início.
- Rota filtrada `/?category=<slug>` depende de TD-06 (pendente): chips como links, "All" = `/`, e um slug desconhecido (o backend responde 404) redireciona para `/`. A primeira página renderizada no servidor e as seguintes via BFF dependem de TD-05; o hook compartilhado com sentinela `IntersectionObserver` nativa depende de TD-07.
- **Sentinela de scroll infinito e botão "Show more" não estão no Figma:** o design mostra apenas o `ProgressCircular` (149:1185) abaixo do grid. A sentinela é um elemento invisível. O botão "Show more" aparece só em erro de carregamento (backend TD-06) e reaproveita `components/subscriptions/load-more-button.tsx`; seu visual não está desenhado.
- **Estados não desenhados:** catálogo vazio (nenhum vídeo publicado), categoria sem vídeos, erro ao carregar a primeira página, erro ao carregar a próxima página (mensagem + "Show more"), fim da lista (sem mais páginas: esconder spinner e sentinela) e primeiro carregamento (skeleton do grid; `components/video/suggested-videos-skeleton.tsx` serve de padrão). Também não estão desenhados o estado de hover/focus dos chips e o estado da lista de chips quando as categorias falham ao carregar.
- Seta de overflow do TabMenu (I143:1150;67:269): só a seta para a direita está desenhada, com posição absoluta fixa para 1440px. Decidir entre implementar a seta (com uma contraparte à esquerda) ou usar scroll horizontal nativo com fade (chip "Figma" I143:1150;67:266 tratado como máscara). Com as 10 categorias do seed + "All", a faixa pode caber em 1440px sem overflow.
- O tamanho de página do grid não está definido no Figma (8 cards = 2 linhas de 4 a 1440px). Definir o `limit` coerente com o número de colunas.
- **Layout responsivo (somente observação, decisão do usuário):** todos os frames têm 1440px. O grid usa flex-wrap com cards de 240–360px, o que reflui naturalmente para menos colunas. A faixa de chips precisa de scroll horizontal em telas estreitas. Não há design mobile.
- VideoCard em grid: o Figma não mostra duration badge sobre a thumbnail (mesma observação da Fase 06). Meta no formato "212K views • 2 hours ago", formatado pelo chamador como nas Fases 05/06.
- Token de gap do grid aparece como `--spacing-6` com valor composto "40px 24px" (inconsistente com o `--spacing-6` = 24px usado no padding). Usar `gap-y-10 gap-x-6` em vez do token.
- O screenshot de 143:948 não mostra nenhum componente na área de conteúdo que falte no `get_design_context`: todos os elementos visíveis no conteúdo principal têm node correspondente.

---


## Screen: Resultados de busca

**Route:** `/search`
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=2724-2139 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:2724:2139`) — referência visual (sem frame próprio): "Main content" da Home 143:948 sem o TabMenu
**Purpose (from project-plan.md):** "Barra de busca (pesquisa por título e canal)"

### Component inventory

| Component (Figma node) | Type | In DS? | Reuse? | Notes |
|---|---|---|---|---|
| Main content (2724:2139) | Presentational | ✗ | new | Wrapper de layout em coluna (`flex-col`, gap 24px, `pb-24`, itens centralizados). Na busca contém só o grid de resultados + indicador de carregamento (o TabMenu 143:1150 é omitido). see screen: Página inicial (grid + filtro por categoria) |
| Search results grid (149:710) | Server-connected | ✗ | `components/search/search-results.tsx (new)` | Wrapper de dados da busca que renderiza o layout compartilhado `components/video/video-grid.tsx (new)` (decisão do usuário 2026-12-29; ver "Video grid layout" em Página inicial). Na busca recebe os vídeos que casam com o termo `q` (título primeiro, depois só canal; mais recentes primeiro em cada grupo) e carrega as páginas seguintes automaticamente via sentinela de scroll infinito (backend TD-06; FE TD-05/TD-07 pendentes; reaproveitar o padrão de `components/subscriptions/use-load-more.ts`). O Figma mostra 8 cards (2×4). see screen: Página inicial (grid + filtro por categoria) |
| VideoCard (149:650) | Local-interactive | ✓ | `components/video/video-card.tsx` | see screen: Página inicial (grid + filtro por categoria). Variante "grid" (já implementada): thumbnail 16px radius (I149:650;143:2507), avatar do canal 40px (I149:650;143:2512), título em 2 linhas (I149:650;143:2515), nome do canal (I149:650;143:2518), meta "212K views • 2 hours ago" (I149:650;143:2523). Navega para `/watch/[publicId]` via `<Link>`; os dados vêm do grid |
| VideoCard (149:670, 149:711, 149:731, 152:1419, 152:1439, 152:1459, 152:1479) | Local-interactive | ✓ | `components/video/video-card.tsx` | see screen: Página inicial (grid + filtro por categoria). Mesma variante de 149:650 |
| Channel avatar no VideoCard (I149:650;143:2512) | Presentational | ✓ | `components/ui/avatar.tsx` | see screen: Página inicial (grid + filtro por categoria). Avatar de iniciais 40px (md); o PublicVideoDto não traz imagem do canal |
| Verified badge (I149:650;143:2519) | Presentational | ✗ | new | see screen: Página inicial (grid + filtro por categoria). Ícone check de 14px (I149:650;143:2520/2521) ao lado do nome do canal; nenhuma capability cobre verificação de canal — não implementar |
| Video grid layout (149:710) | Presentational | ✗ | `components/video/video-grid.tsx (new)` | see screen: Página inicial (grid + filtro por categoria) |
| ProgressCircular (149:1185) | Presentational | ✓ | `components/ui/spinner.tsx` | see screen: Página inicial (grid + filtro por categoria). Spinner de 40px abaixo do grid, mostrado enquanto a próxima página de resultados carrega pela sentinela de scroll infinito |

### Verbs of intent

| Verb | Component | Capability (project-plan.md) |
|---|---|---|
| Exibir vídeos cujo título ou canal corresponde ao termo pesquisado | Search results grid | "Barra de busca (pesquisa por título e canal)" |
| Carregar mais resultados da busca ao rolar até o fim da lista | Search results grid | "Paginação ou scroll infinito nas listagens de vídeos" |

### Observations

- **Sem frame dedicado no Figma** (decisão do usuário 2026-12-28): a referência visual é o "Main content" (2724:2139) da Home 143:948, com o grid 149:710 e o loader 149:1185. O TabMenu de categorias (143:1150) fica totalmente de fora: nesta fase a busca não se combina com filtro por categoria.
- O campo de busca da TopNav e o resto do shell (TopNav 147:563, SideNav 150:959, Account panel 150:1267) estão inventariados na seção "Shell de navegação". O envio do formulário navega para `/search?q=<termo>` (TD-04 pendente).
- **Cabeçalho de resultados não desenhado:** não há título com o termo pesquisado (ex.: "Resultados para “termo”") nem contagem. Definir no slice se a página mostra o termo acima do grid.
- **Estado "nenhum resultado" não desenhado:** nenhum frame cobre uma busca sem vídeos correspondentes; é preciso definir um empty state.
- **Termo inválido não desenhado:** `q` ausente, vazio ou com menos de 2 caracteres após trim (ou mais de 100) não tem tratamento visual. Decidir entre mensagem inline, redirecionamento para a Home ou estado vazio orientativo.
- **Limite de taxa (429) não desenhado:** a busca é limitada por endereço do cliente (30 req/60 s). Falta mensagem para "muitas buscas, tente novamente em instantes", tanto na primeira página quanto ao carregar mais.
- **Erro de carregamento não desenhado:** se a primeira página falhar, não há estado de erro. Se uma página seguinte falhar, o botão "Show more" aparece só nesse caso (backend TD-06; reaproveitar `components/subscriptions/load-more-button.tsx`) e também não está desenhado.
- **Paginação:** o Figma mostra o `ProgressCircular` (149:1185) abaixo do grid, o que corresponde ao carregamento automático por sentinela de scroll infinito (TD-06). A forma da primeira página no servidor, das páginas seguintes via BFF com o endereço do visitante repassado e do hook compartilhado com IntersectionObserver nativo depende de TD-05/TD-07 (pendentes).
- **Mobile/responsivo:** todos os frames têm 1440 px e não há layout mobile desenhado. O grid é flex-wrap com cards de `min-w-240`/`max-w-360`, então reflui naturalmente para menos colunas. O comportamento em telas estreitas fica como observação (decisão do usuário 2026-12-28).
- Textos do VideoCard ("212K views • 2 hours ago", títulos e canais) são conteúdo de exemplo da Home, não de resultados de busca. Não há realce do termo buscado no título nem no canal; não implementar destaque, porque não está desenhado.
- Nenhum componente aparece só no screenshot: o que o screenshot mostra além do grid e do loader é o TabMenu, que está no `get_design_context` e foi excluído de propósito.

---


## Screen: Shell de navegação (TopNav, SideNav, painel da conta)

**Route:** `/` (layout de navegação compartilhado: `/`, `/search`, `/subscriptions`; TopNav também em `/watch/[publicId]`)
**Figma:** https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-1267 (node `Wa3MJdwiXSgQW2VqZ9q4Zu:150:1267`); SideNav: https://www.figma.com/design/Wa3MJdwiXSgQW2VqZ9q4Zu/FC-Tube?node-id=150-959
**Purpose (from project-plan.md):** "Header/navbar com logo, barra de busca, botão de login/avatar e navegação"

### Component inventory

| Component (Figma node) | Type | In DS? | Reuse? | Notes |
|---|---|---|---|---|
| TopNav (147:563; instâncias 150:1269, 150:962) | Local-interactive | ✗ | `components/layout/top-nav.tsx (new)` | Barra superior 62px, `bg-background` + `border-b`, `min-w-[320px]`, px 16. Três grupos: menu + logo (62:1859), busca (62:1877), ações (62:1888). Descrição do componente no Figma (62:1858): "menu trigger, brand logo, search field, voice search, Create button, and account avatar". Ela mesma só guarda estado de UI (abrir SideNav/drawer, abrir painel da conta); o I/O fica nos filhos. Substitui `components/layout/header-strip.tsx` (TD-01, ainda pendente: layouts por route group) |
| Menu button (I147:563;62:1860) | Local-interactive | ✓ | `components/ui/icon-button.tsx` | Gatilho do menu, 40×34, sem fundo. A partir de `lg` recolhe/expande a SideNav inline; abaixo de `lg` e na página de watch abre a SideNav como drawer à esquerda (TD-03, pendente). Precisa de `aria-label` e `aria-expanded`. Figma não desenha estado pressionado |
| Menu icon (I147:563;62:1861) | Presentational | ✗ | `components/icons/menu-icon.tsx (new)` | Vetor hamburger 20×14 |
| BrandLogo (I147:563;3051:135; 3050:135) | Presentational | ✓ | `components/auth/brand-logo.tsx` | Instância Size=sm (ícone 33.75×30 + "StreamTube" Inter Semi Bold 20). Inclui `components/icons/streamtube-icon.tsx`. Envolver em `<Link href="/">` é papel da TopNav; o logo continua Presentational |
| Search field (I147:563;62:1878) | Server-connected | ✗ | new | Form só de submit (TD-04, pendente): ao enviar, navega para `/search?q=`. O campo vem preenchido com `q` quando a rota é `/search`. No cliente, aplica a mesma regra da API (2–100 caracteres após trim) com dica inline. Quem busca os resultados é a página de resultados, mas o campo é o gatilho da intenção de busca, então fica Server-connected como na fase 05 (form com resultado vindo do servidor). Composite proposto: `components/layout/search-form.tsx (new)`. Figma não desenha foco, erro nem botão de limpar |
| Search input (I147:563;62:1879) | Local-interactive | ✓ | `components/ui/input.tsx` | Pill esquerdo `bg-secondary` + `border`, `rounded-l-full`, h 44, placeholder "Search" (62:1880, Inter Semi Bold 18, `muted-foreground`). Restilizar o Input (cantos só à esquerda). Usar `type="search"` com label acessível |
| Search submit button (I147:563;62:1881) | Local-interactive | ✗ | new | Segmento direito `bg-secondary` + `border`, `rounded-r-full`, 72×44, com o ícone de lupa. É só o `type="submit"` do Search field; a intenção pertence ao form |
| Search icon (I147:563;62:1882) | Presentational | ✗ | `components/icons/search-icon.tsx (new)` | Lupa 18px. Também é o ícone que fica no lugar do campo abaixo de `md` (TD-03) |
| Voice search button (I147:563;62:1883) | Local-interactive | ✗ | new | Círculo 46px `bg-secondary` com mic. Não renderizar (decisão do usuário 2026-12-28) |
| Mic icon (I147:563;62:1886) | Presentational | ✗ | `components/icons/mic-icon.tsx (new)` | Grupo 13×18 dentro do Voice search button. Não renderizar (decisão do usuário 2026-12-28) |
| Create IconButton "+" (I147:563;70:31) | Local-interactive | ✓ | `components/ui/icon-button.tsx` | IconButton 44×40 `bg-secondary`, `rounded-full`, ícone add (156:3581). Não existe fluxo de upload no frontend. Não renderizar (decisão do usuário 2026-12-28) |
| Add icon (I147:563;70:31;156:3581) | Presentational | ✗ | `components/icons/add-icon.tsx (new)` | Ícone "add" 24px. Não renderizar (decisão do usuário 2026-12-28) |
| Account avatar (I147:563;62:1892) | Server-connected | ✓ | `components/ui/avatar.tsx` | Elipse 36px (62:1893) com foto. A API não tem imagem de avatar, então usar Avatar com fallback de iniciais. O que aparece depende da sessão do servidor: logado mostra o avatar, que abre o Account panel; anônimo mostra o botão de login (`/login`, rota existe), que não está desenhado (ver Observations). A sessão só guarda `channelSlug`, então as iniciais precisam do nome vindo do servidor ou de um fallback a partir do slug (TD-02, pendente) |
| SideNav (152:1499 no Home; 152:1588 no Left Menu; 152:1734 no Account User Menu) | Local-interactive | ✗ | `components/layout/side-nav.tsx (new)` | Coluna de 256px, `border-r`, py 14. Descrição no Figma (62:1580): "2 variants for collapsed and expanded states". Só o estado expandido aparece nos frames inspecionados. Guarda estado de UI: recolhido/expandido, drawer aberto e item ativo pela rota. O I/O fica no bloco de inscrições. Inline a partir de `lg`, drawer abaixo de `lg` e no watch (TD-03) |
| Nav item "Home" (I152:1499;62:1620) | Local-interactive | ✗ | new | Linha 46px, `rounded-[radius-2]`, ícone + "Home" (Inter Body/LG). `<Link href="/">`. Tem `bg-card` aplicado, mas `card` = `background` (branco), então não há destaque de item ativo visível (ver Observations). Item reutilizável proposto: `components/layout/side-nav-item.tsx (new)` |
| Home icon (I152:1499;62:1622) | Presentational | ✗ | `components/icons/home-icon.tsx (new)` | Casa preenchida, 24.67×22.67 |
| Nav item "Subscriptions" (I152:1499;62:1630) | Local-interactive | ✗ | new | `<Link href="/subscriptions">` (página existe desde a fase 06). Mesmo item reutilizável do Home. Só para usuário logado: oculto para anônimo (decisão do usuário 2026-12-29), coerente com o bloco de inscrições, também só para logado. SideNav anônima mostra só "Home" |
| Subscriptions icon (I152:1499;62:1632) | Presentational | ✗ | `components/icons/subscriptions-icon.tsx (new)` | Ícone de inscrições 25×24 |
| Divider (I152:1499;62:1635, I152:1499;62:1697) | Presentational | ✗ | new | Linha de 1px em `border`. 62:1635 separa Home/Subscriptions do grupo "You" — com o grupo "You" oculto, não renderizar 62:1635 (decisão do usuário 2026-12-29); 62:1697 fecha a lista de canais. O Frame 25 (62:1617) também tem `border-b` próprio |
| Section heading "You" (I152:1499;62:1638) | Presentational | ✗ | new | Inter Semi Bold 18. Os dois únicos itens do grupo ficam ocultos, então o grupo inteiro (Frame 27, 62:1636) fica vazio. Não renderizar: o grupo fica sem itens (decisão do usuário 2026-12-29) |
| Nav item "Your videos" (I152:1499;62:1653) | Local-interactive | ✗ | new | Linha 46px com ícone de play. Sem página de destino. Não renderizar (decisão do usuário 2026-12-28) |
| Your videos icon (I152:1499;62:1655) | Presentational | ✗ | `components/icons/your-videos-icon.tsx (new)` | Não renderizar (decisão do usuário 2026-12-28) |
| Nav item "Liked videos" (I152:1499;62:1664) | Local-interactive | ✗ | new | Linha 46px com ícone thumb up outline. Sem página de destino. Não renderizar (decisão do usuário 2026-12-28) |
| Liked videos icon (I152:1499;62:1666) | Presentational | ✗ | `components/icons/liked-videos-icon.tsx (new)` | Thumb up outline 25×24. Pode reaproveitar `components/icons/thumb-up-icon.tsx` se for o mesmo glifo. Não renderizar (decisão do usuário 2026-12-28) |
| Subscribed channels list (I152:1499;62:1669) | Server-connected | ✓ | `components/subscriptions/subscribed-channels.tsx` | Bloco "Subscriptions" da SideNav (Frame 26): título + lista de 6 canais + divider. Só para logado: busca as inscrições do usuário ao montar, com skeleton (TD-02, pendente). Reuso: o componente atual recebe `items` e tem título fixo "Channels" e mensagem de vazio da página `/subscriptions`. A SideNav precisa do título "Subscriptions" e de vazio compacto. Proposta: parametrizar título/vazio (prop `heading`/variante `sidebar`) e criar um wrapper cliente para o fetch, por exemplo `components/layout/side-nav-subscriptions.tsx (new)`, sem duplicar a lista. Figma não define limite de itens nem "Show more" |
| Section heading "Subscriptions" (I152:1499;62:1671) | Presentational | ✗ | new | Inter Semi Bold 18, px 13. Hoje está embutido como `<h2>` em `subscribed-channels.tsx` com texto "Channels" (ver linha acima) |
| Channel row (I152:1499;62:1673, 62:1677, 62:1681, 62:1685, 62:1689, 62:1693) | Local-interactive | ✗ | new | Linha 38px: Avatar 26px + nome (Inter Body/LG). `<Link>` para `/channels/[nickname]`. Essa página ainda não existe (conhecido desde a fase 06); manter o link mesmo assim. Já implementado inline em `subscribed-channels.tsx` |
| Avatar (I152:1499;62:1675 e irmãos 62:1679/1683/1687/1691/1695) | Presentational | ✓ | `components/ui/avatar.tsx` | Elipses 26px com foto no Figma. A API não tem imagem, então usar fallback de iniciais (`lib/initials.ts`), como já faz `subscribed-channels.tsx` |
| Overlay (150:1394) | Local-interactive | ✗ | `components/ui/sheet.tsx (new)` | Backdrop `bg-overlay` (#00000080) em tela cheia sob o Aside. Clicar fecha o painel. Vem do primitivo shadcn Sheet (TD-03, pendente) |
| Account panel / Aside (150:1373) | Server-connected | ✗ | `components/layout/account-panel.tsx (new)` | Painel 320px ancorado à direita, altura total, `bg-card`, sombra à esquerda. Descrição no Figma (121:399): "Account dropdown menu … shown over the Top nav after avatar click". Ao abrir, busca o canal do próprio usuário (nome, nickname) (TD-02, pendente), porque a sessão só guarda `channelSlug`. Montado sobre `components/ui/sheet.tsx (new)` com `side="right"`. Estados de carregando/erro não desenhados (ver Observations) |
| Panel header "Account" (I150:1373;116:375) | Presentational | ✗ | new | Faixa de 69px com `border-b`: título "Account" (116:376, Inter Semi Bold 18) + botão fechar. Mapear para `SheetTitle` |
| Close button (I150:1373;116:377) | Local-interactive | ✓ | `components/ui/icon-button.tsx` | Ícone "close" 24px, fecha o painel (`SheetClose`). Precisa de `aria-label` |
| Close icon (I150:1373;116:377) | Presentational | ✗ | `components/icons/close-icon.tsx (new)` | Glifo "close" 24px |
| Profile block (I150:1373;116:381) | Presentational | ✗ | new | Bloco com `border-b`, p 16: avatar 64px + coluna de texto. Recebe por props os dados que o Account panel buscou; não faz I/O próprio |
| Profile avatar (I150:1373;116:383) | Presentational | ✓ | `components/ui/avatar.tsx` | 64px, foto no Figma. Usar fallback de iniciais (sem imagem na API). Precisa de tamanho `lg`/64px: confirmar se `avatar.tsx` já tem esse tamanho |
| Channel name "TechMaster Studio" (I150:1373;116:385) | Presentational | ✗ | new | Inter Body/LG `foreground`, truncado com ellipsis |
| Channel nickname "@techmaster2024" (I150:1373;116:386) | Presentational | ✗ | new | Inter Body/MD `muted-foreground`, truncado. Formato "@" + nickname |
| Menu item "Edit Channel" (I150:1373;116:388) | Local-interactive | ✗ | new | Linha com `border-b`, ícone 16px + texto. Sem página de destino. Não renderizar (decisão do usuário 2026-12-28) |
| Edit icon (I150:1373;116:390) | Presentational | ✗ | `components/icons/edit-icon.tsx (new)` | Não renderizar (decisão do usuário 2026-12-28) |
| Menu item "Sign Out" (I150:1373;116:393) | Server-connected | ✗ | new | Linha com `border-b`, ícone 16px + "Sign Out". Encerra a sessão pela rota de logout que já existe (`app/api/auth/logout`) e depois recarrega a navegação no estado anônimo. Figma não desenha estado pendente nem erro. Item de menu reutilizável proposto: `components/layout/account-panel-item.tsx (new)` |
| Sign-out icon (I150:1373;116:395) | Presentational | ✗ | `components/icons/sign-out-icon.tsx (new)` | Seta saindo, 16px |

### Verbs of intent

| Verb | Component | Capability (project-plan.md) |
|---|---|---|
| Pesquisar vídeos por título ou nome do canal | Search field | "Barra de busca (pesquisa por título e canal)" |
| Exibir avatar do usuário logado ou botão de login conforme a sessão | Account avatar | "Header/navbar com logo, barra de busca, botão de login/avatar e navegação" |
| Exibir os canais em que o usuário está inscrito na navegação lateral | Subscribed channels list (SideNav) | "Header/navbar com logo, barra de busca, botão de login/avatar e navegação" |
| Exibir nome e @nickname do canal do usuário no painel da conta | Account panel / Aside | "Header/navbar com logo, barra de busca, botão de login/avatar e navegação" |
| Encerrar a sessão do usuário | Menu item "Sign Out" | "Header/navbar com logo, barra de busca, botão de login/avatar e navegação" |

### Observations

- **Fora deste inventário:** o conteúdo principal das páginas (grid de vídeos, chips de categoria, resultados de busca, paginação) está nas seções "Página inicial" e "Resultados de busca". Nos frames 150:1267 e 150:959 o corpo à direita da SideNav está vazio.
- **Itens ocultos por decisão do usuário (2026-12-28):** Voice search button + mic icon, Create "+" + add icon, "Your videos", "Liked videos" e "Edit Channel" com seus ícones têm linha na tabela, mas não são renderizados e não têm verbos. O heading "You" (62:1638) e o divider acima dele (62:1635) também não são renderizados, porque o grupo fica vazio (decisão do usuário 2026-12-29).
- **Camadas ocultas no próprio Figma (`hidden="true"` no metadata da SideNav 152:1499):** "Frame 2" (I152:1499;62:1599, a marca/logo dentro da SideNav), "Frame 6" (62:1625), "Frame 9/10/12" (62:1642, 62:1647, 62:1659) e "weui:arrow-outlined" (62:1639, seta ao lado de "You"). Não aparecem no screenshot nem no `get_design_context`, por isso não têm linha. A marca oculta sugere que a variante drawer pode repetir o logo no topo da SideNav. Decidir na implementação do drawer.
- **Screenshot × get_design_context:** todos os elementos visíveis nos screenshots de 150:1267 e 150:959 aparecem no `get_design_context`. Nenhum componente visível só no screenshot.
- **Variante recolhida da SideNav:** a descrição do componente (62:1580) cita "2 variants for collapsed and expanded states", mas só a expandida (256px) aparece nos frames inspecionados. A variante recolhida (rail só com ícones, ou SideNav escondida) precisa ser extraída do component set 62:1580 ou derivada. TD-03 (pendente) recomenda o colapso via hamburger a partir de `lg`.
- **Estados não desenhados, a construir no mesmo estilo:**
  - (a) **TopNav anônima:** botão de login no lugar do Account avatar, levando a `/login` (rota existe). Reusar `components/ui/button.tsx` (variante secondary/outline, rounded-full). Não há frame.
  - (b) **SideNav anônima:** só o item "Home" — sem o item "Subscriptions", sem o bloco de canais e sem a busca correspondente (decisão do usuário 2026-12-29).
  - (c) **Skeleton do bloco de inscrições** enquanto a busca ao montar não volta (TD-02): linhas de 38px com círculo de 26px + barra de texto.
  - (d) **Inscrições vazias:** mensagem compacta. A mensagem atual de `subscribed-channels.tsx` foi escrita para a página `/subscriptions`.
  - (e) **Erro ao carregar inscrições:** degradar em silêncio ou mostrar texto curto, sem quebrar o shell.
  - (f) **Item ativo por rota:** Home em `/`, Subscriptions em `/subscriptions`, nenhum em `/search` e no watch. O Home tem `bg-card`, mas `card` = `background`, então o Figma não mostra destaque visível. Sugestão: `bg-muted`/`bg-accent` + `aria-current="page"`.
  - (g) **Account panel carregando** (skeleton no Profile block) **e com erro** (texto curto + Sign Out continua disponível).
  - (h) **Sign Out pendente/erro.**
  - (i) **Hover/foco** de todos os itens de navegação e dos botões da TopNav.
- **Responsivo / mobile (só observação, sem linhas extras; todos os frames têm 1440px — decisão do usuário 2026-12-28):** pela recomendação pendente de TD-03:
  - SideNav inline a partir de `lg`, recolhível pelo hamburger.
  - Abaixo de `lg` e na página `/watch/[publicId]`, a SideNav vira drawer à esquerda.
  - Abaixo de `md`, o campo de busca vira um ícone (Search icon) que expande o form.
  - Drawer e Account panel usam o primitivo shadcn Sheet: `components/ui/sheet.tsx (new)`.
  - A TopNav tem `min-w-[320px]` no Figma. Em larguras pequenas a lógica de grupos com gap 64px e o `pl-[90px]` do campo de busca precisam ser revistos.
- **Mapeamento de capability da SideNav e do painel:** nenhuma capability da fase cita sidebar ou painel da conta explicitamente. Os verbos de inscrições na lateral, perfil no painel e Sign Out foram ligados a "Header/navbar … botão de login/avatar e navegação" (o painel abre a partir do avatar; a lista de canais é navegação).
- **Dependências de decisão pendentes:** TD-01 (route groups: remove `components/layout/header-strip.tsx`, que hoje se esconde nas rotas de auth), TD-02 (busca no cliente via BFF das inscrições e do próprio canal, com skeleton), TD-03 (breakpoints e Sheet), TD-04 (form de busca só com submit, regra de 2–100 caracteres). Para o canal do próprio usuário no Account panel não existe hoje rota BFF em `app/api/me/` (só `subscriptions`), então a implementação depende de TD-02.
- **Links para página inexistente:** os Channel rows apontam para `/channels/[nickname]`, que ainda não existe (desde a fase 06). Mantidos como link.
- **Imagens:** o Figma usa fotos em todos os avatares (TopNav 36px, canais 26px, perfil 64px). A API não expõe imagem, então todos usam fallback de iniciais do `components/ui/avatar.tsx`.
- **Acessibilidade:**
  - Menu button com `aria-expanded`/`aria-controls`.
  - Botões só com ícone (menu, busca, fechar) com `aria-label`.
  - SideNav como `<nav aria-label>`.
  - Account panel com foco preso e Esc para fechar (vem do Sheet/Radix Dialog).
  - Campo de busca com label acessível e a dica de validação ligada via `aria-describedby`.

---


## Reconciliation summary

| Capability (project-plan.md) | Covered by | Screens |
|---|---|---|
| "Header/navbar com logo, barra de busca, botão de login/avatar e navegação" | Account avatar (avatar ou botão de login), Subscribed channels list (SideNav), Account panel / Aside, Menu item "Sign Out" | / (shell compartilhado: /, /search, /subscriptions; TopNav também em /watch/[publicId]) |
| "Layout responsivo para dispositivos móveis" | Capability sem verbo de servidor (decisão do usuário 2026-12-29): Menu button + SideNav (inline ≥ `lg`, drawer abaixo e no watch), Overlay/Account panel sobre `components/ui/sheet.tsx (new)`, Search icon (busca recolhida abaixo de `md`), Video grid layout (reflow 240–360px), faixa de chips com scroll horizontal | / (shell), /, /search |
| "Página inicial com grid de vídeos (thumbnail, título, canal, visualizações e tempo de publicação)" | Video grid (+ Video grid layout, VideoCard grid) | / |
| "Filtro de vídeos por categoria na home" | TabMenu, Video grid | / (`/?category=<slug>`) |
| "Barra de busca (pesquisa por título e canal)" | Search field (TopNav), Search results grid | / (shell), /search |
| "Paginação ou scroll infinito nas listagens de vídeos" | Video grid, Search results grid | /, /search |

## Open questions

- **Estados não desenhados — Home/Busca:** catálogo vazio, categoria sem vídeos, busca sem resultados, `q` ausente/inválido (< 2 ou > 100 caracteres após trim), 429 da busca (primeira página e "carregar mais"), erro da primeira página, erro da próxima página com o botão "Show more" (reaproveitar `components/subscriptions/load-more-button.tsx`), fim da lista e skeleton do primeiro carregamento. Definir aparência no plano.
- **Cabeçalho da página de resultados:** mostrar o termo pesquisado (ex.: "Resultados para “termo”") acima do grid ou não? Não desenhado.
- **Seta de overflow dos chips (I143:1150;67:269):** implementar seta(s) de rolagem ou usar scroll horizontal nativo com fade na borda (chip "Figma" 67:266 como máscara)? Com as 10 categorias do seed + "All" a faixa pode caber em 1440px.
- **Rótulos dos chips:** vêm de `GET /categories` (seed em PT: educacao, entretenimento, …); os rótulos do Figma são amostras. Definir o texto de "All" (manter em inglês, como o restante da UI, ou traduzir).
- **Tamanho de página dos grids** (`limit`) não definido no Figma (8 cards = 2 linhas de 4 a 1440px).
- **Estados não desenhados — shell:** TopNav anônima (botão de login), skeleton/vazio/erro do bloco de inscrições na SideNav, item ativo por rota (`bg-card` = `background` no Figma, sem destaque visível), Account panel carregando/erro, Sign Out pendente/erro, hover/foco.
- **Variante recolhida da SideNav:** o component set 62:1580 cita "collapsed and expanded", mas só a expandida aparece nos frames — rail só com ícones ou SideNav escondida a partir de `lg`? A marca oculta (I152:1499;62:1599) sugere logo no topo do drawer.
- **Bloco de inscrições da SideNav:** parametrizar `components/subscriptions/subscribed-channels.tsx` (título "Subscriptions", vazio compacto) + wrapper cliente `components/layout/side-nav-subscriptions.tsx (new)`; quantos canais exibir (Figma mostra 6, sem "Show more")?
- **Iniciais do Account avatar na TopNav:** a sessão só guarda `channelSlug`; usar iniciais do slug ou buscar o nome do canal antes de abrir o painel (TD-02)?
- **Duration badge no VideoCard grid:** ausente na variante grid do Figma (pendência herdada da Fase 06).
- **Links para `/channels/[nickname]`** (Channel rows da SideNav e cards) seguem apontando para rota sem página — fora do escopo.
- **Decisões técnicas pendentes que moldam a implementação:** TD-01 (route groups, remove `components/layout/header-strip.tsx`), TD-02 (dados do shell via BFF + nova rota `/api/channels/me`), TD-03 (breakpoints + Sheet), TD-04 (form só de submit → `/search?q=`), TD-05 (RSC 1ª página + BFF com endereço do visitante), TD-06 (`/?category=`, slug desconhecido → `/`), TD-07 (hook compartilhado + `IntersectionObserver`).
