# Fechamento da auditoria de órfãos — 2026-12-17

Estado final dos 9 itens de categoria A listados em `itens-a.csv`. Medido no commit
`c824b391` da `main` mais as 6 branches de feature desta sessão aplicadas por merge local
(branch local `scan/combinado`, não publicada).

## O que foi ligado

| Item | Feature | PR | Onde ficou ligado |
|---|---|---|---|
| A2 | Excluir log de erro | #1311 | `src/pages/ErrorMonitoringPage.tsx` — botão em `ErrorRow` com `AlertDialog`, visível só para admin (`usePermissions().isAdmin()`), chamando `useDeleteErrorLog` |
| A3 | Detalhe do registro externo | #1312 | `src/pages/ExternalDataPage.tsx` — coluna "Ver" abre `src/pages/externalData/ExternalRecordDialog.tsx`, que consome `useExternalRecord` |
| A4 | Perfil do motorista lê do banco | #1314 | `src/components/drivers/DriverProfileModal.tsx` usa `useDriver`; `DriverProfileTabs.tsx` mostra `useLatestDriverEvaluation` |
| A5 | Editar motorista | #1315 | `src/pages/drivers/DriverEditDialog.tsx` novo, acionado pelo menu de `DriverCard.tsx` em `src/pages/DriversPage.tsx` (admin/manager), usando `useUpdateDriver` |
| A6 | Galeria de conquistas | #1316 | `src/pages/ProfilePage.tsx` — card com `ACHIEVEMENTS` e `RARITY_COLORS` de `useAchievementsSystem` |
| A7 | Histórico de atualizações do cache | #1318 | `src/pages/cacheMonitoring/CacheRefreshHistoryCard.tsx` em `src/pages/CacheMonitoringPage.tsx` (só admin), com `useCacheRefreshHistory` relido de `cache_refresh_log` |

As 6 PRs ficaram **abertas**: a fila do GitHub Actions do repositório parou de despachar jobs
por volta de 02:24 UTC de 2026-12-17 (20 runs em fila, `in_progress=0`) e os jobs obrigatórios
`test`, `build` e `E2E (Playwright)` foram cancelados pela própria plataforma após ~94 min de
fila. A `main` tem branch protection com 7 required checks, então o merge é recusado enquanto
eles não passarem. É infraestrutura de CI — pelo AGENTS.md, decisão do dono.

## O que não foi ligado, e por quê

| Item | Estado | Motivo |
|---|---|---|
| A1 | Reclassificado para **B (duplicata)** | O app já avisa offline com banner fixo no topo: `src/App.tsx:148` monta `OfflineIndicator`, que renderiza o banner em `OfflineIndicator.tsx:12-25`. Um badge no cabeçalho mostraria a mesma informação ao mesmo tempo. |
| A8 | **BLOQUEADO** | Ligar `useOfflineSettings` (`src/hooks/useOfflineStorage.ts:233`) cria a 6ª cópia de preferências do usuário (as outras 5 vivem em `localStorage`, em `useSoundSettings`, `usePushNotifications`, quiet hours e type preferences). Unificar é mudança de arquitetura — AGENTS.md > Postura reserva isso ao dono. |
| A9 | **AGUARDANDO APROVAÇÃO** | A action `get-driver` existe na edge (`supabase/functions/lalamove-api/index.ts:1769`), está liberada para viewer (`:1125`) e tem rota no gateway (`route.ts:104`), mas nenhum chamador. Ligar significa polling por pedido aberto, o que consome quota da API Lalamove — custo, e AGENTS.md > Postura exige o dono. |

## Verificação local da combinação das 6 branches

```
node scripts/inventario/gerar-rotas.mjs --check  -> inventario/estado/rotas.json em dia
npx tsc --noEmit -p tsconfig.app.json            -> exit 0
node scripts/ci/lint-ratchet.mjs                 -> baseline=108, atual=101, novas=0
node scripts/ci/a11y-button-name-ratchet.mjs     -> violations: 0 (baseline: 0)
npx vitest run                                   -> 267 arquivos, 2394 testes, todos passaram
npm run build                                    -> built in 2.96s
```

Re-scan de órfãos sobre a mesma combinação: 869 arquivos `.ts/.tsx` em `src/`, 267 de teste,
602 de produção, 597 alcançáveis, **5 órfãos** — os mesmos 5 de categoria B/D do inventário
inicial (`chart.tsx`, `schemas.generated.ts`, `useSystemHealth.ts`, `lalamoveGuards.ts`,
`wcag.ts`). Nenhum item A continua órfão. Exports sem consumidor caíram de 566 para 557;
os símbolos de A2–A7 saíram da lista, e só `OfflineStatusBadge` (A1→B) e `useOfflineSettings`
(A8) seguem nela, de propósito.

## NÃO VERIFICADO

- Estado real das tabelas em produção (`runtime_error_logs`, `drivers`, `driver_evaluations`,
  `cache_refresh_log`) e das policies de RLS: nenhum MCP desta sessão aponta para
  `iecgydonctmabiijadsf` (AGENTS.md > Banco). Tudo foi lido nas migrations do repositório.
- Comportamento das 6 telas em produção: as PRs não mergearam, então não há deploy para medir.
- `npx knip@5` não roda neste repositório (`Module load error`), então o inventário saiu de um
  grafo de imports próprio, com cada órfão confirmado por `grep` do caminho e dos exports.
