# Mapa do repositório — referência para agentes

Ler quando precisar saber onde fica algo antes de buscar por texto.

## Onde olhar primeiro

| Precisa de | Leia |
|---|---|
| Visão geral, fluxos desenhados, tabelas, edges, hooks | `README.md` (≈46 KB, com índice no topo) |
| Camadas, decisões e integrações | `docs/ARCHITECTURE.md` |
| O que está quebrado / dívida levantada | `docs/AUDITORIA_TECNICA_2026-09.md`, `docs/audit_report.md`, `SECURITY_CHECKLIST.md` |
| Inventário de funcionalidades (o que existe de verdade) | `docs/LEVANTAMENTO_COMPLETO_FUNCIONALIDADES.md`, `docs/FUNCIONALIDADES_E_FERRAMENTAS.md` |
| Qual banco, migrations, GitHub, deploy, API Lalamove, regras de domínio | `AGENTS.md` + `docs/agentes/*.md` (esta pasta) |
| Operação (incidente, plantão, simulação de falha) | `docs/RUNBOOK_LALAMOVE.md`, `docs/TROUBLESHOOTING.md`, `docs/LALAMOVE_FAILURE_SIMULATION.md` |
| Contratos de API e webhooks | `docs/API_CONTRACTS.md`, `docs/API_REFERENCE.md`, `docs/WEBHOOK_HANDLER.md`, `docs/LALAMOVE_API_V3.md` |
| Fila, cache, logs, screening, cron | `docs/JOB_QUEUE_SYSTEM.md`, `docs/QUEUE_SYSTEM.md`, `docs/CACHE_SYSTEM.md`, `docs/LOGGING_AND_HEALTH.md`, `docs/SCREENING_SYSTEM.md`, `docs/CRON_JOBS.md` |
| Decisões registradas | `docs/adr/001-rls-first-architecture.md`, `docs/adr/002-driver-locations-partitioning.md` |
| Camada de mapas (Google Maps × Mapbox): análise, planos de 100 etapas, decisões D1–D12/M1–M10 | `docs/planos/README.md`, `docs/planos/ANALISE_GOOGLE_MAPS_X_LALAMOVE_V2.md`, `docs/planos/PLANO_GOOGLE_MAPS_100_ETAPAS.md`, `docs/planos/PLANO_MAPBOX_100_ETAPAS.md`, `docs/MAPBOX.md` |
| Histórico | `CHANGELOG.md`, `docs/LALAMOVE_MASTER_ANALYSIS.md`, `docs/LALAMOVE_SCORECARD.md`, os `lalamove_*.md/html/docx/pdf` da raiz — contexto, **não** fonte de verdade |

Nenhum dos docs listados acima é gerado por script; **são gerados**: `docs/contexto/**` (workflow `contexto.yml`, publica na branch `contexto`) e `inventario/estado/*.json` (workflow `inventario-estado-semanal.yml`) — editar esses à mão se perde na próxima execução. todos foram escritos à mão em sessões anteriores e **podem estar
desatualizados** (o `docs/DEPLOYMENT.md`, por exemplo, ainda descreve só o deploy pela Lovable). Divergência
entre doc e código: o código ganha; corrija o doc no mesmo PR.

## Mapa rápido

| Onde | O que tem |
|---|---|
| `src/App.tsx` | **todas** as rotas (`<Route>`), cada uma com `ProtectedRoute requiredRole` / `requireMFA` — é o índice real das telas |
| `src/pages/` | 54 páginas `*Page.tsx` + subpastas por domínio (`orders/`, `drivers/`, `reports/`, `approvals/`, `lalamove/`, `settings/`, `permissions/`, `heatmap/`, `incidents/`, `evaluations/`, `ip-whitelist/`, `ratelimit/`, `map-tools/`, `alert-configurations/`) |
| `src/components/` | 131 componentes em `ui/` (shadcn) + por domínio: `dashboard/`, `orders/`, `drivers/`, `map/`, `alerts/`, `approvals/`, `notifications/`, `reports/`, `webhooks/`, `health/`, `admin/`, `auth/`, `layout/`, `pwa/`, `debug/`, `lalamove/` |
| `src/hooks/` | 82 hooks (`useLalamove`, `useLalamoveUapi`, `useJobQueue`, `usePermissions`, `useMFA`, `useDrivers`, `useApproval*`, `useCache*`, `useMetrics`…) + `__tests__/` |
| `src/lib/` | regra de negócio do Lalamove fora do React: `lalamove-api.ts`, `lalamoveValidation.ts`, `lalamoveGuards.ts`, `lalamoveTimeline.ts`, `lalamoveErrors.ts`, `lalamoveOrderEdit.ts`, `uapi-proxy.ts`, `cep.ts`, `phone.ts`, `external-data-config.ts` |
| `src/utils/` | `logger.ts`, `exportUtils.ts`, `alertSounds.ts`, `timeUtils.ts`, `webVitals.ts` |
| `src/services/` | `errorMonitoring.ts` (as classes de domínio citadas no `README` vivem em `src/lib/` e nas edges) |
| `src/integrations/supabase/` | `client.ts`, `types.ts` (**gerado** — não editar à mão), `previewAuthStorage.ts` |
| `src/integrations/lovable/` | `index.ts` (auth brokerado do preview Lovable) |
| `src/types/` | `lalamove.ts`, `driver.ts`, `index.ts` (+ `__tests__/`) |
| `src/i18n/locales/` | `pt-BR.json`, `en.json`, `es.json` |
| `supabase/functions/` | Edge functions + `_shared/` (`contract.ts`, `schemas.ts`, `cors.ts`, `logger.ts`, `telemetry.ts` e os dois `contract*.test.ts`). A contagem muda a cada PR — rode `ls -d supabase/functions/*/ | grep -v _shared | wc -l` em vez de confiar em número fixo |
| `supabase/migrations/` | Um `.sql` por mudanca de schema. A contagem muda a cada PR: `ls supabase/migrations/*.sql | wc -l` (277 em 2026-12-14, faixa `20241231000000` … `20261228130000`) |
| `supabase/config.toml` | `project_id` + `verify_jwt` por função — leia antes de criar edge nova |
| `e2e/` | Playwright, specs `*.e2e.ts` + `helpers/auth.ts`. Contagem: rode `ls e2e/*.e2e.ts | wc -l` em vez de confiar em número fixo |
| `scripts/` | só `seed-database.ts` fica solto na raiz (é o `npm run seed`); os 21 one-offs de sessões antigas (`apply-*`, `fix-*`, `list-tables*`, `seed-contacts`, `set-user-admin`…) foram arquivados em `scripts/legacy/` (item 78 — leia o `README.md` de lá antes de rodar qualquer um: vários reabrem RLS permissiva). As subpastas são o caminho certo: `scripts/ci/` = guards que o CI roda, `.githooks/` = hooks de git (item 76), `scripts/inventario/`, `scripts/ai-context/`, `scripts/graphify/`, `scripts/db-audit/`, `scripts/qa/`, `scripts/ui-audit/`, `scripts/vercel/` |
| raiz | só código e config do app; entregáveis de análise e dados de negócio saíram da raiz na etapa 057 (`docs/integracoes/README.md`). Workflows do **n8n** ficam em `n8n/workflows/`, fora do build do front |
| `Makefile` | atalhos de desenvolvimento e Supabase local (`make dev/test/typecheck/start/stop/db-reset/db-migrate/backup`; `make deploy` dispara o `deploy-edges.yml`, nunca faz push na main) |

## Comandos

O repo usa **npm**: há `package-lock.json` e **não** há `bun.lock` — `npm ci` (é o que o CI roda).

- testes unitários só do que você tocou: `npx vitest run <caminho>` (`vitest.config.ts`: `jsdom`, setup em
  `src/test/setup.ts`, inclui `src/**/*.{test,spec}.{ts,tsx}`, piso de cobertura 44/37/39/46
  (statements/functions/branches/lines) medido sobre **todo** o `src/` — `coverage.all` ligado, então módulo
  sem teste entra na conta com zero);
- typecheck: `npx tsc --noEmit -p tsconfig.app.json` (o CI roda `npx tsc --noEmit`, que resolve as
  referências de `tsconfig.json`);
- lint dos arquivos tocados: `npx eslint <arquivos>` (`eslint.config.js`);
- E2E: `npx playwright test` (ou `npm run test:e2e`); sobe o Vite na porta 8080 sozinho;
- contratos das edges: `deno test --allow-net --allow-env supabase/functions/_shared/contract.test.ts
  supabase/functions/lalamove-webhook/security.test.ts`;
- guards do padrão de agentes: `node scripts/ci/check-agents-md-integrity.mjs`,
  `node scripts/ci/commit-msg-lint.mjs <arquivo>` e `node --test scripts/ci/*.unit.mjs`;
- banco local: `bash scripts/db/replay.sh` aplica **todas** as migrations do zero num Postgres descartável,
  em ordem de nome de arquivo, com as quebras conhecidas em `scripts/db/replay-excecoes/` (o `supabase db
  reset` puro deve parar na primeira delas, não testado com a CLI; ver `scripts/db/README.md`).

**Hooks de git versionados em `.githooks/`** (`pre-commit` roda `scripts/ci/check-repo-secrets.mjs` e
`scripts/pre-commit-secrets.sh`; `commit-msg` roda `scripts/ci/commit-msg-lint.mjs`). São ligados por
`npm install` (`prepare` → `scripts/ci/install-git-hooks.mjs`, que grava `core.hooksPath=.githooks`);
num clone sem `npm install`, ative com `node scripts/ci/install-git-hooks.mjs`.

## Grafo de código (graphify) — detalhes

`npm run graph:setup` → `scripts/graphify/setup.sh`; precisa de `uv` ou `pipx`. Só `GRAPH_REPORT.md` e
`manifest.json` de `graphify-out/` vão para o Git; `graph.json`/`graph.html` cada clone gera o seu. Frescura: compare `git rev-parse --short HEAD` com a linha
"Built from commit" de `graphify-out/GRAPH_REPORT.md`; se divergir, `graphify update .` (só AST, sem custo
de API). Os hooks `PreToolUse` em `.claude/settings.json` chamam `graphify hook-guard` e não fazem nada
onde o graphify não estiver instalado. Em sessão de nuvem, `.claude/hooks/session-start.sh` instala o
graphify e gera o grafo em segundo plano (log em `graphify-out/.session-start.log`; pula se o grafo já é do
commit atual).
