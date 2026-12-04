# phase-06-social-interactions-frontend — Screen Inventory Progress

**Status:** completed
**Screens:** 2/2 completed

## Reconciled screen list

| # | Screen name | URL (fileKey:nodeId) | Status |
|---|-------------|----------------------|--------|
| 1 | Página de visualização do vídeo — interações sociais | Wa3MJdwiXSgQW2VqZ9q4Zu:152:2219 | completed |
| 2 | Área de inscrições (feed dos canais seguidos) | Wa3MJdwiXSgQW2VqZ9q4Zu:143:948 | completed |

## Screens removed as out-of-scope

- ~~Página pública do canal (Channel Show 155:1926) — Subscribe + contagem de inscritos~~ — user (2026-12-03): fora do escopo; a página do canal não existe no frontend (slice frontend da Fase 04 nunca construído). Gap registrado para um futuro slice frontend da Fase 04.

## Decisions log

- ✓ [DECISION: Figma não desenha thread de respostas, toggle "N replies", "Show more" nem excluir próprio comentário — como tratar?] — resolved (user 2026-12-03): inventariar 152:2219 e registrar as peças ausentes em Observations/Open questions, construídas com primitivas existentes no mesmo estilo visual.
- ✓ [DECISION: /subscriptions não tem frame próprio — qual referência?] — resolved (user 2026-12-03): usar o grid de Home "Catalog Show" (143:948) como referência visual do feed; lista de canais seguidos no topo da página inspirada na seção "Subscriptions" da SideNav (Left Menu 150:959). Shell SideNav/TopNav não entra neste slice.
- ✓ [DECISION: Channel Show (155:1926) entra?] — resolved (user 2026-12-03): fora do escopo.
- ✓ [DECISION: comments sort (158:3856)] — resolved (user 2026-12-03): Presentational, rótulo estático.
- ✓ [DECISION: ProgressCircular (149:1185) em /subscriptions] — resolved (user 2026-12-03): spinner como estado de carregamento do Button "Show more".
