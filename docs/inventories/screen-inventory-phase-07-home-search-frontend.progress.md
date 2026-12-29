# phase-07-home-search-frontend — Screen Inventory Progress

**Status:** completed
**Screens:** 3/3 completed

## Reconciled screen list

| # | Screen name | URL (fileKey:nodeId) | Status |
|---|-------------|----------------------|--------|
| 1 | Página inicial (grid + filtro por categoria) | Wa3MJdwiXSgQW2VqZ9q4Zu:143:948 | completed |
| 2 | Resultados de busca | Wa3MJdwiXSgQW2VqZ9q4Zu:2724:2139 | completed |
| 3 | Shell de navegação (TopNav, SideNav, painel da conta) | Wa3MJdwiXSgQW2VqZ9q4Zu:150:1267 | completed |

## Screens removed as out-of-scope

- ~~Shell mobile (drawer, busca recolhida)~~ — user (2026-12-28): sem frame mobile no Figma; estados mobile derivados de TD-03 vão para Observations/Open questions do shell, sem tela própria.

## Decisions log

- ✓ [DECISION: shell (TopNav/SideNav/painel da conta) como seção própria ou dentro da Home?] — resolved (user 2026-12-28): seção própria "Shell de navegação", Figma 150:1267 (Home com painel da conta aberto) + Left Menu 150:959; Home e Busca listam só o conteúdo principal.
- ✓ [DECISION: /search sem frame — qual referência?] — resolved (user 2026-12-28): "Main content" da Home (2724:2139, grid + loader) sem o TabMenu de categorias, como a Fase 06 fez para /subscriptions.
- ✓ [DECISION: links sem destino (Your videos, Liked videos, Edit Channel, "+" criar, mic)] — resolved (user 2026-12-28): não renderizar (ocultar).
- ✓ [DECISION: mobile sem frames] — resolved (user 2026-12-28): só Observations/Open questions do shell, a partir de TD-03.
- ✓ [DECISION: Nav item "Subscriptions" (I152:1499;62:1630) para anônimo — mostrar (rota redireciona ao login) ou esconder?] — resolved (user 2026-12-29): esconder para anônimo.
- ✓ [DECISION: caminho do grid compartilhado — Home `components/home/home-feed.tsx (new)` × Busca `components/video/video-grid.tsx (new)`] — resolved (user 2026-12-29): layout `components/video/video-grid.tsx (new)` + wrappers `components/home/home-feed.tsx (new)` e `components/search/search-results.tsx (new)`.
- ✓ [DECISION: heading "You" (62:1638) oculto por consequência (grupo vazio) — confirmar] — resolved (user 2026-12-29): ocultar heading e divider 62:1635.
- ✓ [DECISION: capability "Layout responsivo para dispositivos móveis" sem verbo de intenção (só componentes Local-interactive)] — resolved (user 2026-12-29): coberta pelos componentes de UI na Reconciliation summary, sem verbo inventado.
