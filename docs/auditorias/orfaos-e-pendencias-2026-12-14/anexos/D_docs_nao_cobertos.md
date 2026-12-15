# D — Documentos de plano/auditoria/relatório NÃO cobertos (ou cobertos em parte) pela auditoria de 05/12/2026

Base: `/home/user/Lalamove_V2` (checkout local, HEAD da sessão). Só leitura. Produção **não** foi consultada
(nenhum MCP aponta para `iecgydonctmabiijadsf`): toda afirmação sobre o banco vivo é **NÃO VERIFICADO**
salvo quando citada da própria auditoria.

Método de cobertura: para cada doc, (1) `grep -F <nome-do-arquivo>` em
`docs/auditorias/PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md`; (2) mapeamento do prefixo de id → doc de origem
(inferido pelo conteúdo dos itens); (3) grep de títulos/termos característicos do doc dentro da auditoria.

Mapeamento de prefixos inferido: UX=PLANO_UX_NAVEGACAO · QA=docs/qa · MSG=PLANO_MENSAGERIA · FE=PLANO_FRONTEND ·
AI=ANALISE_EXAUSTIVA · DT=docs técnicos (JOB_QUEUE, CACHE, CRON, LOGGING, README, DEPLOYMENT, LEVANTAMENTO, ADR 002…) ·
MB=PLANO_MAPBOX (docs/planos) · GM=PLANO_GOOGLE_MAPS · PIM=docs/backups · AT=AUDITORIA_TECNICA_2026-09 ·
SC=**SECURITY_CHECKLIST.md** (não o LALAMOVE_SCORECARD) · P=docs/pendencias · AR=audit_report.md · CI=docs/ci ·
PE=PLANO_ESTADO · PD=pendencias-dono · LM=LALAMOVE_MASTER_ANALYSIS · MIG=reconciliação de migrations · GW=ACHADO_GATEWAY.

---

## 1. Tabela de cobertura

| Doc | Data (do conteúdo) | Itens planejados/recomendados (aprox.) | Coberto pela auditoria |
|---|---|---|---|
| docs/LALAMOVE_MASTER_ANALYSIS.md | 26/07/2026 | 30 etapas + 3 erratas + 5 riscos + matriz §9 (~30 linhas) | **parcial** (só LM-3, LM-A2) |
| docs/LALAMOVE_FAILURE_SIMULATION.md | ~07/2026 (Fase 0 do master) | 31 cenários | **não** |
| docs/LALAMOVE_SCORECARD.md | pós-etapa 30 (sem data) | 22 dimensões + 2 lacunas | **parcial** (só genérico em P-12/P-14/AI-B25) |
| docs/audit_report.md | 14/05/2026 | 11 itens de checklist + 3 recomendações + 4 rotinas + matriz de risco (4) | **parcial** (AR-1/2/6/7/8; 5.1/5.2 via P-02/P-03) |
| docs/AUDITORIA_TECNICA_2026-09.md | 09/2026 | Top-10 + 15 itens de roadmap | sim (AT-10…29; Top-10 #1–#9 conferidos feitos) |
| docs/PLANO_ESTADO_LALAMOVE_V2_2026-11-21.md | 21/11/2026 | 3 ações do dono + 7 decisões + 8 fases | **parcial** (PE-1, PE-7, PE-8; fases via AI-*) |
| docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md | 21/11/2026 | ~150 (fases, §11, §12, go-live) | sim (61 ids AI-*; §12 parcial) |
| docs/MIGRATION_RECONCILIATION_2026-11.md | 21/11/2026 | 5 decisões | **parcial** (MIG-SUPERSEDED) |
| docs/auditorias/AUDITORIA_LEDGER_MIGRATIONS_2026-11.md | 22/11/2026 | 3 bugs + 4 decisões de tabela | **não** (tudo conferido como feito no repo) |
| docs/AUDITORIA_PRS_FECHADAS_2026-11.md | 21/11/2026 | 0 pendências (relatório histórico) | não (nada a cobrir) |
| docs/ACHADO_GATEWAY_PROXY_2026-11.md | 11/2026 | 1 | sim (GW-1) |
| docs/GEO_PENDENCIAS.md | ~22/11/2026 | ~11 | sim (MB-100, MB-063 e outros) |
| SECURITY_CHECKLIST.md | sem data | 38 checkboxes | **parcial** (18 SC-* + AT-29) |
| docs/SECURITY.md (checklist §) | sem data | 9 checkboxes | **não** (duplica o SECURITY_CHECKLIST) |
| CHANGELOG.md (Roadmap) | 1.6.0 = 22/11/2026 | 10 checkboxes | **parcial** (DT-28/29/30) |
| docs/DEPLOYMENT.md (checklist pós-deploy) | sem data | 5 | parcial (DT-44) |
| docs/CONTRIBUTING.md / docs/GEO_PROVIDERS.md (checklists-modelo) | — | 6 / 7 | n/a (template, não pendência) |
| n8n/README.md | 26/11/2026 | 4 passos pós-import + rotação | **parcial** (F03 em linha 1214; rotação em QA-001) |
| inventario/estado/README.md + rotas.json + edges.json | 08/11/2026 (gerado) | 4 artefatos | **não** |
| docs/integracoes/README.md | ~11/2026 | 1 regra | n/a |
| docs/pendencias/P-01…P-16 | 20–26/11/2026 | 16 | **parcial** (ids P-04/05/06/12/13/14/15/16; P-01/02/03/07/08/09/10/11 só indiretamente) |
| docs/pendencias/_ordem.md, _linha-de-base.md, _regras-de-negocio.md, README.md | 21/11 – 05/12/2026 | ~12 afirmações/regras | **não** |
| docs/agentes/pendencias-dono.md | 22/11 (rev. 29/11) | 2 blocos | parcial (PD-*) |
| docs/agentes/regras-dominio.md | vivo | regras | parcial (5 menções; regra de MFA não conferida) |
| docs/ci/README.md, MATRIZ_EDGE_TABELA.md | vivo | — | sim (CI-2…5) |
| scripts/*/README.md (ci, db-audit, inventario, supabase_snapshot, uapi-collector, vercel…) | vivo | afirmações de estado | **não** |
| claude/mapbox-x-lalamove-v2-plano-100-etapas-2026-11-21.md | 21/11/2026 | 100 etapas (113 `[ ]`) | **não** (cópia antiga do PLANO_MAPBOX) |
| docs/planos/ANALISE_GOOGLE_MAPS_X_LALAMOVE_V2.md | 21/11/2026 | ~8 "pendente" → etapas GM | sim via GM-* |
| docs/planos/*_ETAPAS.md (UX, FE, MSG, GM, MB) | 21–22/11/2026 | 740 etapas | sim |
| docs/qa/00…05 | 11–12/2026 | 300 etapas | sim — **exceto 6 itens abertos do 05-PROGRESSO** (190, 204, 207, 210, 241, 293) |
| docs/backups/plano-pim-* | 21/11/2026 | ~25 | sim (PIM-*) |
| docs/adr/001-rls-first-architecture.md | sem data | 4 regras | **parcial** (2 menções; status "Proposto") |
| docs/adr/002-driver-locations-partitioning.md | — | 1 | sim (DT-18) |
| README, ARCHITECTURE, JOB_QUEUE_SYSTEM, QUEUE_SYSTEM, CACHE_SYSTEM, CRON_JOBS, LOGGING_AND_HEALTH, LEVANTAMENTO, FUNCIONALIDADES | 2025–2026 | "próximos passos"/"melhorias futuras" | sim/parcial (DT-*) |
| WEBHOOK_HANDLER, SCREENING_SYSTEM, LALAMOVE_API_V3, RUNBOOK_*, TROUBLESHOOTING, GEO_CONTRACT, DATA_DICTIONARY, API_REFERENCE, API_CONTRACTS | referência | sem plano | não (só consistência) |
| .hermes.md | vivo | regras de operação | **não** |
| .github/PULL_REQUEST_TEMPLATE.md | — | checklist-modelo | n/a |
| .claude/, .agents/, .codex/ | — | sem plano | n/a |

---

## 2. Itens por documento (não cobertos / parciais)

Formato: **[severidade] [status] Título** — fonte — evidência no código — o que falta.

### 2.1 docs/LALAMOVE_MASTER_ANALYSIS.md (roteiro de 30 etapas)

Conferência etapa a etapa (só as pendentes ou com falha viram item; as feitas vão resumidas no fim).

- **[alta] [implementado_com_falha] Etapa 28 — alerta CRITICAL de falha de auth v3/UAPI só existe no `lalamove-gateway`, que os fluxos de pedido não usam** — LALAMOVE_MASTER_ANALYSIS.md:456, riscos :470-471; LALAMOVE_FAILURE_SIMULATION.md A3 — o alerta `LALAMOVE_AUTH_FAILURE` está em `supabase/functions/lalamove-gateway/index.ts:119-162,353`. Mas cotação/pedido/cancelamento/detalhe chamam `lalamove-api` direto: `src/components/orders/NewOrderDialog.tsx:325,430`, `OrderDetailModal.tsx:119,158,176`, `FetchOrderDialog.tsx:29`, `ImportCSVDialog.tsx:120`; e os painéis UAPI chamam `lalamove-uapi` direto (`src/hooks/useLalamoveUapi.ts:66`, `src/lib/lalamove-api.ts:133,174`). Em `lalamove-api` o 502 (que é como a v3 responde a credencial inválida, risco 4 do doc) vira "Lalamove indisponível" (`lalamove-api/index.ts:188-193`) **e é re-tentado** (`:167-168`, 502 retryable). `grep 10007|LALAMOVE_AUTH_FAILURE` em lalamove-api/lalamove-uapi = 0. — Falta: classificar 401/502-de-auth no `lalamove-api` e `ret=10007` no `lalamove-uapi` como `AUTH_FAILED` (sem retry) e disparar o mesmo alerta dedupado; ou fazer o front passar pelo gateway.
- **[media] [implementado_com_falha] Etapa 27 — telemetria por endpoint em `query_telemetry` só cobre o caminho do gateway** — LALAMOVE_MASTER_ANALYSIS.md:455; SCORECARD dim 20 — `query_telemetry` só é gravada em `lalamove-gateway/index.ts:86-104` (e no geo-gateway). `lalamove-api` só grava `lalamove_rate_limits` (`index.ts:42-80`). Como os fluxos principais não passam pelo gateway (item acima), criar/cancelar pedido não gera telemetria por endpoint. — Falta: gravar a mesma linha de telemetria em `lalamoveRequest()` do `lalamove-api` e no `uapiRequest()` do `lalamove-uapi`.
- **[media] [implementado_com_falha] Etapa 13 — `x-request-id` ponta a ponta** — LALAMOVE_MASTER_ANALYSIS.md:430 — o `lalamove-api` gera um `Request-ID` próprio por chamada (`index.ts:185`) e não lê o `x-request-id` do front; o ID só é persistido em `lalamove_rate_limits` (`:72`). A propagação front→edge→Lalamove só existe via gateway (`lalamove-gateway/index.ts:175,186`). — Falta: aceitar `x-request-id` (validado como UUID, cf. ANALISE §12.1) no `lalamove-api` e usá-lo como `Request-ID`.
- **[media] [parcial] Etapa 14 — token bucket respeitando `ratelimits-*`** — LALAMOVE_MASTER_ANALYSIS.md:431 ("Nenhum 429/42201 sob carga simulada"); FAILURE_SIMULATION E1 — só há observação: `persistRateLimit` grava headers e loga CRITICAL quando `remaining <= 10` (`lalamove-api/index.ts:42-80`) + retry com `Retry-After` (`:260-262`). Nenhum throttle preventivo (`grep throttle|bucket` = 0 em `lalamove-api` e `_shared/lalamove-rate-limits.ts`). Não há teste de carga. — Falta: bloquear/adiar a chamada quando o último snapshot de `lalamove_rate_limits` do endpoint indicar quota esgotada; teste com rajada simulada.
- **[baixa] [parcial] Etapa 5 — mapa completo de `ret` UAPI** — LALAMOVE_MASTER_ANALYSIS.md:306-325 — `src/lib/lalamoveErrors.ts` cobre 10002…70004, mas `40125/40126` (survey) não aparecem em `src/` nem nas edges (grep vazio). — Falta: incluir 40125/40126 (informativo).
- **[baixa] [implementado_com_falha] Doc se declara "fonte única de verdade" mas a matriz §9 está velha** — LALAMOVE_MASTER_ANALYSIS.md:8-11, 345-397, 461-471 — a matriz marca ❌ para `PATCH /v3/orders` (existe: `lalamove-api/index.ts:421`, `src/lib/lalamoveOrderEdit.ts`), rate-limit headers (existe: `:42-80`), `deliveryItemSpecification` (existe: `NewOrderDialog.tsx:263`, `lalamoveCatalog.ts:26`), extratos (existe: `UapiStatementPanel.tsx`), chaves no bundle (grep `promo-llm-unified|promo-lalamove-2026` em src = 0). Risco 1 de §11 já mitigado. A ANALISE_EXAUSTIVA §12.8 (linha ~560) manda substituir este doc + scorecard. — Falta: carimbar §9/§11 como histórico ou atualizar.
- Feitas (evidência resumida): 2 tipos canônicos (`src/types/lalamove.ts`, 0 `any`); 4 catálogo (`src/lib/lalamoveCatalog.ts`); 6 enums (`src/types/lalamove.ts`); 7 cidade×serviço (`NewOrderDialog.tsx:29,68-80`); 8 SR por serviço (`NewOrderDialog.tsx:209`); 9 item spec; 10 TTL + recotação (`NewOrderDialog.tsx:310-322,420-428`); 11 PATCH; 12 motivo de cancelamento local (`lalamove-api/index.ts:1010-1073`); 15 retry por classe (`:160-168,260`); 16/23 frota/motorista (`OrderDetailModal.tsx:135-142,567`); 17 timeline (`src/lib/lalamoveTimeline.ts`); 19 chave fora do bundle; 20 cursor (`lalamove-uapi/index.ts:332,424`); 21 extrato; 22 cupons (`src/lib/uapiErrors.ts`, `types/lalamove.ts:284`); 24 refresh 20 h com claim (`lalamove-token-refresh/index.ts:21-22,100,308`); 25/26 contrato + errata (`src/lib/__tests__/lalamoveContract.test.ts:86-98`); 29 runbook; 30 scorecard. Etapa 3 (`hasDriver`) = LM-3 (coberto).

### 2.2 docs/LALAMOVE_FAILURE_SIMULATION.md (31 cenários)

- **[alta] [implementado_com_falha] A3 — chave v3 revogada (502) classificada como indisponibilidade** — FAILURE_SIMULATION.md A3 — mesma evidência do item 2.1/etapa 28 (`lalamove-api/index.ts:167-168,188-193`). — Falta: idem.
- **[media] [parcial] E1 — 429 / quota esgotada sem controle de taxa** — FAILURE_SIMULATION.md E1 — ver etapa 14 acima.
- **[media] [implementado_com_falha] E5/E6 — correlação e custo por endpoint** — FAILURE_SIMULATION.md E5, E6 — só via gateway (ver etapas 13 e 27).
- Demais cenários conferidos como tratados: A1 (chave fora do bundle), A4/A5 (refresh 20 h + claim de dedup `lalamove-token-refresh/index.ts:22,308-313`), B1/B6 (recotação e confirmação de novo preço `NewOrderDialog.tsx:310-428`), B2/B3/B4, C6 (Request-ID estável como chave de idempotência `lalamove-api/index.ts:106,184` + guarda de duplo clique `NewOrderDialog.tsx:122,397`), D3 (ordem de status — `decideTransition`, já citado em QA-127), E2/E3 (retry/backoff e `AbortController` `lalamove-api/index.ts:145-151`). A2 = LM-A2 (coberto).

### 2.3 docs/LALAMOVE_SCORECARD.md (22 dimensões, "Média 10,0/10")

- **[media] [implementado_com_falha] Notas 10/10 contraditas por evidência do próprio repo** — LALAMOVE_SCORECARD.md:8-31 — dim 1 ("15 ações no lalamove-gateway"): gateway dava 500 em produção (GW-1, ACHADO_GATEWAY); dim 12 (webhooks): janela anti-replay de 5 min recusa retentativa legítima (AI-B20) e webhook sem tráfego real (DT-27); dim 14 (POD/POP): POD repetido apaga foto (QA-128); dims 20/21: telemetria e alerta de auth só no gateway (item 2.1); dim 7/8/10 ok. A auditoria só trata o tema de forma genérica (P-12/P-14/AI-B25), sem rebaixar este arquivo. — Falta: rebaixar dims 1, 12, 14, 20, 21 com link para os achados, ou apagar o scorecard (ANALISE §12.8 / go-live "scorecard substituído").

### 2.4 docs/audit_report.md (Lovable, 14/05/2026)

- **[media] [implementado_com_falha] Relatório afirma capacidades que não existem e segue citado como origem do backlog** — audit_report.md:16-24, 37-42, 63-66, 79, 97 — "Status Geral: Operacional e Seguro"; secrets "no Supabase Vault" (no código as chaves Lalamove vêm de `Deno.env` nas edges; Vault NÃO VERIFICADO para elas); dispatcher com "Push" (`send-notification/index.ts` não tem canal push: grep `case 'push'` = 0); painel com "uso de CPU das Edge Functions" (grep `cpu` em `src/pages`/`src/components` = 0); "RLS em 100% das tabelas" (NÃO VERIFICADO; contradito pela auditoria em QA-041/SC-14); "6.1 Sincronização Bitrix24 ✅" vs DT-03 (nunca ativada). Ainda listado como origem em `docs/pendencias/_linha-de-base.md:67`. — Falta: carimbar como histórico/obsoleto.
- **[baixa] [nao_implementado] Rotina "Contínuo: monitorar ROUTE_DEVIATION para ajustar sensibilidade da IA"** — audit_report.md:111 — o desvio é calculado por regra em `check-driver-alerts/index.ts:117-121` (sem IA) e não há relatório/tela de sensibilidade. — Falta: decidir se a rotina existe; senão remover.
- **[baixa] [candidato a descomissionamento] 6.1 Sincronização Bitrix24 / rotação trimestral de secrets Bitrix24** — audit_report.md:97,110 — decisão do dono de 28/11/2026: Bitrix24 sai do ecossistema. Não investir.
- Cobertos pela auditoria: recomendações 1 e 2 (AR-1, AR-2), rotina mensal RLS (AR-8), trimestral (AR-7), Bitrix cron (AR-6), 5.1/5.2 (P-02/P-03, adiados V3).

### 2.5 docs/PLANO_ESTADO_LALAMOVE_V2_2026-11-21.md

- **[alta] [implementado_com_falha] "Enum `order_status` não cobre `CANCELED`" — resíduo no import em massa da UAPI** — PLANO_ESTADO:176-178 (Fase 1, "INSERT pós-criação falha em silêncio") — o baseline acrescentou só `QUOTED`, `ASSIGNING_DRIVER`, `DELIVERING` (`supabase/migrations/20261122120000_baseline_order_status_values.sql:16-18`); o enum tem `CANCELLED` (2 L) (`src/integrations/supabase/types.ts:5071-5082`). Mas `supabase/functions/lalamove-uapi/import-status.ts:14` mapeia o código UAPI 3 para **`'CANCELED'`**, e `lalamove-uapi/index.ts:681` (update) e `:697` (insert) gravam esse valor em `lalamove_orders.status`. Resultado: todo pedido cancelado vindo do `bulk-import` falha com erro de enum (vai para `errors[]`, `:685-687,707-709`) e um pedido local `ON_GOING` cancelado na Lalamove nunca vira cancelado. O teste `import-status.test.ts:32` só confere as chaves, não os valores. `ORDEM_STATUS` (`import-status.ts:18-28`) também não conhece `CANCELLED`, então um pedido já `CANCELLED` local fica "vocabulário desconhecido". — Falta: mapear 3 → `'CANCELLED'`, incluir `CANCELLED` no rank, teste que valide os valores contra o enum de `types.ts`. Não está na auditoria (só AI-B9 cita o bulk-import, por papel).
- **[baixa] [feito] Ação 3 — PR #134 (9 testes do gateway na CI)** — PLANO_ESTADO:190-192 — `ci.yml:183` cita `supabase/functions/lalamove-gateway/route.test.ts`. Doc não foi atualizado.
- **[baixa] [feito] "SPECIAL_REQUESTS_BY_SERVICE usa códigos de outro mercado"** — PLANO_ESTADO:179-180 — movido para `supabase/functions/_shared/specialRequests.ts:16` com teste de paridade `src/lib/__tests__/lalamoveSpecialRequests.parity.test.ts`. Doc não foi atualizado.
- Cobertos: rotação (PE-1), escalonamento (PE-7), decisões (PE-8), seed (AI-7.4), webhook oficial (AI-B19/B20), n8n F01–F04 (linha 1214 da auditoria), Fase 6 Bitrix24 (AI-1.7/B21 — **candidato a descomissionamento**).

### 2.6 docs/MIGRATION_RECONCILIATION_2026-11.md e docs/auditorias/AUDITORIA_LEDGER_MIGRATIONS_2026-11.md

- **[baixa] [implementado_com_falha] Decisão "NÃO recriar `audit_log`" contrariada sem nota** — MIGRATION_RECONCILIATION.md:31,47-53 — `supabase/migrations/20261121192500_restore_audit_log.sql` recriou a tabela; `geo-admin/index.ts:124` grava nela; `20261126190000_audit_log_policies_restritas.sql`. CHANGELOG:23 e `MapsSettingsPage.tsx:1023` prometem auditoria em `audit_log`. — Falta: anotar a reversão da decisão no doc (e o mesmo para `cache_refresh_log`/`job_queue_processing_log`, recriadas em `20261123150000`/`20261123160000`).
- AUDITORIA_LEDGER: os 3 bugs (UNIQUE parcial, `refresh_duration_ms`, `apply-fixes`) e as tabelas novas conferem com o repo (`ls supabase/functions` não tem mais `apply-fixes`; migrations 20261123150000/160000 existem; limpeza agendada em `20261204140000_schedule_processing_log_cleanup.sql`). Sem pendência nova.

### 2.7 SECURITY_CHECKLIST.md (38 itens) e docs/SECURITY.md (9 itens)

Itens que a auditoria não cobriu (SC-* cobre 18):
- **[media] [nao_implementado] "Require PR reviews"** — SECURITY_CHECKLIST.md:20 — `scripts/ci/github-settings-baseline.json:57`: `required_approving_review_count=0` (consistente com AGENTS.md "mergeie sem aprovação"). — Falta: registrar como exceção consciente ou ligar revisão obrigatória para os caminhos "regra 8" (CODEOWNERS em `supabase/migrations/`, `.github/workflows/`).
- **[baixa] [feito, doc desmarcado]** `.env` no `.gitignore` (`.gitignore:16-17`; `git ls-files .env` vazio), TS strict (`tsconfig.app.json:25`), Dependabot (`.github/dependabot.yml`; baseline `dependabot_security_updates: enabled`), lockfile, branch protection (baseline :57), HMAC (`lalamove-webhook/index.ts:270-290`), retry/backoff (`lalamove-api/index.ts:260`), HTTPS/HSTS (`vercel.json:18`). — Falta: marcar (AT-29 já pede sincronizar).
- **[baixa] [implementado_com_falha] "Webhooks limitados (100/min)"** — SECURITY_CHECKLIST.md:42 — limite em `Map` por isolate (`lalamove-webhook/index.ts:30-33,83`); já coberto como QA-050.
- **[baixa] [nao_implementado] docs/SECURITY.md:66-76 duplica o checklist (todos `[ ]`)** — dois checklists de segurança divergentes. — Falta: manter um só.

### 2.8 CHANGELOG.md — Roadmap

- **[baixa] [implementado_com_falha] Roadmap "[1.6.0] Planejado" colide com a 1.6.0 já lançada** — CHANGELOG.md:10 vs :456-470 — itens 1.6.0/1.7.0 em boa parte entregues (relatórios/export, dashboard, PWA, modo escuro `src/hooks/useScheduledTheme.ts`, papéis granulares). "Webhooks de saída" = só canal n8n (`send-notification/index.ts:412,507`) → parcial. Notificações offline/multi-tenancy/API pública = DT-28/29/30 (cobertos). — Falta: refazer a seção Roadmap.

### 2.9 inventario/estado/ (manifesto "estado real")

- **[media] [iniciado_abandonado] Inventário congelado em 08/11/2026 e a automação semanal não consegue entregar** — inventario/estado/README.md:1-12; `.github/workflows/inventario-estado-semanal.yml:19-23` — `edges.json` (`gerado_em` 2026-11-08) lista `apply-fixes`, `mapbox-proxy`, `migrate-helper`, `seed-fix-rls` (não existem mais) e não lista `geo-admin`, `geo-gateway`, `mcp-query`, `passkey-login`, `telemetry-csp-report`, `zapp-callback`; `node scripts/inventario/gerar-rotas.mjs --check` → "rotas.json desatualizado" (arquivo diz 54 rotas/35 itens de menu; gerado agora: 57/50). O próprio workflow admite que a PR aberta com `GITHUB_TOKEN` não dispara o `ci.yml` e fica bloqueada pelas required checks. — Falta: usar token de app/PAT para a PR (ou `workflow_dispatch` no ci.yml) e regerar. Mexe em workflow → dono.
- **[media] [implementado_com_falha] Gerador de rotas conta `requireMFA={false}` como MFA** — `scripts/inventario/gerar-rotas.mjs:191` (`/requireMFA(?![A-Za-z0-9_])/`) — rodado agora devolve `rotas_com_mfa: 49` de 57, mas `src/App.tsx` tem 49 `<ProtectedRoute`, 32 com `requireMFA={false}` → 17 exigem MFA. Agentes que consultam `rotas.json` para RBAC/MFA terão dado falso. — Falta: tratar `={false}` e o padrão `true` do `ProtectedRoute.tsx:24`.
- **[baixa] [implementado_com_falha] `banco.json` "nunca gerado — não há token"** vs workflow que documenta o secret `SUPABASE_ACCESS_TOKEN` criado em 21/11 (`inventario-estado-semanal.yml:13-17`) — README e workflow se contradizem. NÃO VERIFICADO se o secret existe.

### 2.10 docs/pendencias (P-01…P-11, _ordem, _linha-de-base, _regras-de-negocio)

- **[media] [implementado_com_falha] Regra de MFA documentada errada (6 ou 7 rotas)** — `docs/agentes/regras-dominio.md:15-17` ("sete rotas") e `docs/pendencias/_regras-de-negocio.md:8` ("6 rotas") — desde a etapa 038 o padrão é exigir MFA (`src/components/auth/ProtectedRoute.tsx:20-24`); hoje 17 rotas exigem e 32 declaram `requireMFA={false}`. O AGENTS.md manda ler regras-dominio antes de mexer em papéis/MFA. — Falta: reescrever a regra ("MFA é padrão; exceções declaradas com `requireMFA={false}`").
- **[baixa] [implementado_com_falha] P-08 e P-09 marcados OBSOLETOS, mas a própria auditoria achou o defeito vivo** — P-08 (geo_blocks) vs QA-041 (baseline ausente no repo); P-09 diz enum com 8 valores, o repo tem 11 (`20261122120000_baseline_order_status_values.sql:16-18`), e a guarda de transição não existe (QA-127). — Falta: reabrir P-08/P-09 com o escopo correto.
- **[baixa] [implementado_com_falha] P-10 afirma que `scripts/` só tem `seed-database.ts`, `pre-commit-secrets.sh` e `ai-context/`** — P-10:12-14 — `ls scripts/` mostra ~27 scripts soltos na raiz (`apply-rls-fix.ts`, `apply-sql-via-management-api.ts`, `fix-dashboard-via-api.ts`, `set-user-admin.ts`…). Remoção já está em PD-SCRIPTS-PERMISSIVOS; o texto do P-10 está errado (grep de JWT/PAT nos scripts: só o padrão do detector).
- **[baixa] [implementado_com_falha] `_ordem.md:22` reafirma "Roteiro 30 etapas (30/30 ✓)" e "100% do planejado"** — contradito pelos itens 2.1 (etapas 13/14/27/28). Coberto em espírito por P-12/P-14, mas o `_ordem.md` não foi corrigido.
- **[baixa] [implementado_com_falha] `_linha-de-base.md:9` aponta para `docs/mapa-repo.md`** — arquivo não existe; o correto é `docs/agentes/mapa-repo.md`.
- P-01 (migration `20261120180500_fix_telemetria_grant_only.sql` existe), P-02/P-03 (adiados V3, decisão do dono), P-07 (OBSOLETO em produção — NÃO VERIFICADO) e P-11 (MFA existe; `_shared/auth.ts:84` exige aal2 nas edges) sem pendência nova.

### 2.11 docs/agentes/pendencias-dono.md

- **[media] [implementado_com_falha] Pendência fantasma para o dono: decidir sobre `cache_refresh_log`, `entity_versions`, `job_queue_processing_log` "que não existem em produção"** — pendencias-dono.md:20-27 — já decidido e executado: `20261123150000_cache_refresh_log_restaurado.sql`, `20261123160000_job_queue_processing_log.sql`, `entity_versions` removida na PR #209 (AUDITORIA_LEDGER_MIGRATIONS:39-46; limpeza agendada em `20261204140000`). — Falta: apagar o bloco (o doc manda apagar a linha ao decidir).

### 2.12 scripts/*/README.md e .hermes.md

- **[media] [implementado_com_falha] `scripts/ci/README.md:89-90` afirma que a `main` "não tem branch protection nem required check"** — contra `github-settings-baseline.json:57` (10 contexts, medido 04/12) e AGENTS.md (7). As ferramentas `reuso-arvore.mjs` e `fila-merge` foram descritas com base nessa premissa. A auditoria (QA-104) só corrigiu github-ci.md/AGENTS.md. — Falta: alinhar o README e revisar se `reuso-arvore`/`fila-merge` assumem o estado certo.
- **[baixa] [iniciado_abandonado] `scripts/db-audit/lote-pendente.mjs` sem workflow que o chame** — `scripts/db-audit/README.md:141` (o próprio README admite). — Falta: ligar ou remover.
- **[baixa] [implementado_com_falha] `.hermes.md:8` "Visibilidade: privado"** — `github-settings-baseline.json:38` `"visibility": "public"` e QA-003. Corrigir junto com o AGENTS.md.

### 2.13 claude/mapbox-x-lalamove-v2-plano-100-etapas-2026-11-21.md

- **[baixa] [implementado_com_falha] Cópia antiga do plano Mapbox, sem status, ainda referenciada** — 490 linhas, 113 `[ ]` (vs 13 `[ ]` e 98 `[x]` em `docs/planos/PLANO_MAPBOX_100_ETAPAS.md`); cita `claude/google-maps-x-…` que não existe; `docs/MAPBOX.md:218` manda ler as decisões M1–M10 nesta cópia. Risco de um agente refazer etapas já entregues. — Falta: apontar `MAPBOX.md:218` para `docs/planos/PLANO_MAPBOX_100_ETAPAS.md` e apagar a cópia.

### 2.14 docs/qa/05-PROGRESSO.md — 6 etapas abertas que a auditoria não listou

- **[media] [nao_implementado] 210 — orçamento Mapbox nasce com limite 0 e `hard_stop`** — `supabase/migrations/20261122130100_geo_foundation.sql:147-155` (`monthly_limit_usd DEFAULT 0`, `hard_stop DEFAULT true`, seed `('mapbox', 0.00)`), `geo_budget_status()` `:171-175`: `blocked` quando gasto > 0 e `warn` nunca dispara com limite 0. Nenhuma migration posterior altera o seed. Valor em produção NÃO VERIFICADO (admin pode ter mudado pela tela). — Falta: seed com limite real ou `hard_stop=false` até o dono definir teto; aviso antes do bloqueio.
- **[baixa] [NÃO VERIFICADO] 241 — trigger de geofence lê `OLD` em INSERT** — `20261128230000_geo_evaluate_tracking_notify_delivery.sql:81,91` ainda usam `OLD.near_stop_cycles`/`OLD.off_route_cycles` sem `TG_OP`. Em PostgreSQL ≥ 11 `OLD` é NULL em INSERT (não "unassigned"), então provavelmente não levanta 55000 como o plano afirma. — Falta: provar com `supabase db reset` + INSERT no ponto de coleta e fechar ou corrigir.
- **[baixa] [NÃO VERIFICADO] 204 — lint que nunca falha / ratchet** — `package.json:10` `eslint .`; ratchet roda em `ci.yml:136`. Não medido nesta leitura.
- **[baixa] [feito, progresso desatualizado] 190** (`src/hooks/useApprovalActions.ts:29-31` usa `.eq('status','PENDING')`), **207** (`src/hooks/useDriverEvaluations.ts` não existe mais; peso só na edge), **293** (baseline `dependabot_security_updates: enabled`). — Falta: marcar `[x]` com evidência.

### 2.15 docs/adr/001-rls-first-architecture.md

- **[baixa] [implementado_com_falha] ADR "Proposto" usado como regra viva** — adr/001:3-4; citado como autoridade em `_regras-de-negocio.md:9`. Regra 2 ("bloqueado por padrão `FOR ALL USING (false)`") não confere com o padrão real (RLS sem policy = deny; há `USING (true)` legados, SC-14). — Falta: promover a "Aceito" com o texto real.

### 2.16 Docs de referência — inconsistências

- **[baixa] [implementado_com_falha] `docs/WEBHOOK_HANDLER.md:21-40` descreve assinatura por header `x-lalamove-signature`** — o formato real é assinatura no corpo (`lalamove-webhook/index.ts:270-290`); o header é só fallback.
- **[baixa] "Próxima revisão: Q1 2026"** em `docs/SCREENING_SYSTEM.md:715` e `docs/ARCHITECTURE.md:967` — vencidas.

### 2.17 n8n/README.md — candidato a descomissionamento

- **[baixa] [candidato a descomissionamento] F00–F04 + bundle (Bitrix24 SPA 1690)** — n8n/README.md:12-51 — todos os fluxos leem/escrevem o Bitrix24 (`n8n/workflows/f02-pedido.json`: `crm.item.get`/`crm.item.update`, `B24_TOKEN` de env) e chamam `rest.lalamove.com` direto com HMAC próprio. Pela decisão do dono de 28/11/2026, não investir: planejar desligar os fluxos ativos e arquivar os JSON. F03 com `x-llm-signature` já está na auditoria (linha 1214).

---

## 3. Consistência entre documentos (resumo)

| Afirmação A | Afirmação B (contradiz) | Evidência |
|---|---|---|
| LALAMOVE_SCORECARD: 22/22 dimensões nota 10 | ACHADO_GATEWAY (gateway 500), AI-B20, QA-128, DT-27; telemetria/alerta só no gateway | §2.1, §2.3 |
| _ordem.md / P-14: "30/30 etapas ✓, 100% implementado" | etapas 13, 14, 27, 28 parciais/com falha | §2.1 |
| audit_report: "Operacional e Seguro", RLS 100%, Bitrix ✅ | AUDITORIA_TECNICA (segurança 5/10), DT-03, QA-041 | §2.4 |
| regras-dominio.md: MFA em 7 rotas; _regras-de-negocio: 6 | ProtectedRoute padrão `requireMFA=true`; 17 rotas com MFA | §2.10 |
| scripts/ci/README: sem branch protection | baseline: 10 required; AGENTS: 7 | §2.12 |
| AGENTS/.hermes/PLANO_ESTADO: repo privado | baseline `visibility: public`, QA-003 | §2.12 |
| MIGRATION_RECONCILIATION: não recriar audit_log/cache_refresh_log/job_queue_processing_log | migrations 20261121192500, 20261123150000, 20261123160000 recriaram | §2.6 |
| pendencias-dono: tabelas a decidir | AUDITORIA_LEDGER: decididas e aplicadas | §2.11 |
| P-08/P-09 OBSOLETOS | QA-041 / QA-127 (defeitos vivos) | §2.10 |
| inventario/estado/rotas.json: 6 rotas com MFA (08/11) / gerador atual: 49 | real: 17 | §2.9 |
| CHANGELOG: 1.6.0 lançada e "1.6.0 Planejado" | — | §2.8 |
| docs/MAPBOX.md:218 → claude/ (cópia sem status) | docs/planos/PLANO_MAPBOX (com status) | §2.13 |
