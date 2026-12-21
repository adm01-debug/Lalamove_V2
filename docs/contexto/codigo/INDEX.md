# Contexto de código do Lalamove V2 para agentes de IA

GERADO AUTOMATICAMENTE por scripts/ai-context/gerar.mjs — não editar à mão; será sobrescrito.
Gerado sob demanda (não há workflow de contexto neste repo); rode o comando abaixo e commite a saída junto do fix. Gere com `node scripts/ai-context/gerar.mjs`. Commit-base: `b2454606a41ea24eefd6d75358d0c2a51b7c6fde` (2026-12-21T11:29:53-03:00).

As regras do dono estão em `AGENTS.md` e `docs/agentes/` — este diretório é só o mapa do código.

## Como usar (leia antes de planejar ou executar qualquer tarefa)
1. **Tela/rota/menu** → `rotas.json` (url → arquivo → hooks → tabelas → edges, com `papel_requerido`/`requer_mfa`) e `modulos.json` (módulo inteiro + dependências entre módulos).
2. **RBAC** → `rbac.json` (rotas por papel, rotas com MFA, divergência menu × ProtectedRoute, tabelas sem RLS).
3. **Hook/serviço/lógica** → `hooks.json`, `logica.json` (quem usa, o que toca, se tem teste).
4. **Edge function** → `edge-functions.json` (verify_jwt, service_role, HMAC, tabelas, env, quem chama, órfãs).
5. **Banco** → `banco.json` (colunas, RLS, policies, índices, FKs, triggers, cron jobs, buckets, drift migration×types, uso no código) — visão do código; o banco vivo exige MCP que esta sessão não tem (`docs/agentes/banco.md`).
6. **Antes de criar arquivo** → `convencoes.json`, `componentes.json` (nomes duplicados, órfãos), `grafo.json` (hubs, ciclos) e `grafo-graphify.json` (grafo por AST, quando gerado).
7. **CI/scripts/deploy/env/integrações/flags** → `ferramentas.json` e `scripts.json`.
8. **Antes de abrir PR** → `testes.json` (comandos e cobertura) e `baseline.json` (alertas, TODOs, hotspots, últimos commits).
Os JSONs são grandes: filtre com `rg`/`jq` pelo caminho/arquivo/tabela da sua tarefa; não carregue tudo.

## Stack
- linguagens: TypeScript (1443), SQL (366), Markdown (157), JavaScript (153), JSON (54), YAML (15), Shell (10), Python (7)
- linguagem_principal: TypeScript
- framework: React
- bundler: Vite
- roteador: react-router-dom (rotas declaradas em src/App.tsx)
- banco: Supabase Cloud (project_id em supabase/config.toml: iecgydonctmabiijadsf)
- edge_runtime: Deno (supabase/functions)
- testes: vitest, playwright, deno test (contratos das edges)
- ui: tailwind, radix/shadcn, lucide, recharts, mapbox-gl
- estado: react-query, zustand
- gerenciador_pacotes: npm (package-lock.json; não há bun.lock)
- node: >=22
- deploy: vercel, github actions
- pastas_fonte: src

## Números
| item | qtd |
|---|---|
| arquivos_total | 2267 |
| arquivos_codigo | 1594 |
| linhas_codigo | 235610 |
| rotas | 57 |
| rotas_protegidas | 46 |
| rotas_com_mfa | 17 |
| itens_menu | 51 |
| modulos | 57 |
| componentes | 340 |
| hooks | 147 |
| edge_functions | 40 |
| tabelas | 106 |
| migrations | 341 |
| cron_jobs | 37 |
| testes | 643 |
| workflows | 10 |
| scripts | 131 |
| docs_md | 157 |

## Onde ficam as coisas
- telas: src/pages (53)
- componentes: src/components (205), src/pages (129), src/hooks (4)
- hooks: src/hooks (114), src/components (27), src/pages (4)
- servicos_logica: src/lib (73), src/integrations (22), src/services (10)
- testes: co-localizado (__tests__) (274), supabase/functions/<edge> (181), co-localizado (*.test) (73)
- edge_functions: supabase/functions
- migrations: supabase/migrations
- scripts: scripts/ci (43), scripts/legacy (21), scripts/db-audit (20)
- rotas: src/App.tsx
- menu: src/components/layout/AppLayout.tsx, src/components/layout/MobileBottomNav.tsx, src/components/layout/sidebar-config.ts, src/lib/shortcuts.ts, src/routes/route-config.ts
- docs: docs (42), (raiz) (5), .github (1)
- nomenclatura: {"componentes":"PascalCase (79%)","hooks":"use + PascalCase","servicos":"camelCase (78%)","edge_functions":"kebab-case (100%)","tabelas":"snake_case (94%)"}
- instruções para agentes no repo: .hermes.md, AGENTS.md, CLAUDE.md, docs/agentes/banco.md, docs/agentes/deploy.md, docs/agentes/github-ci.md, docs/agentes/incidentes.md, docs/agentes/lalamove-api.md, docs/agentes/mapa-repo.md, docs/agentes/mensageria.md, docs/agentes/navegacao.md, docs/agentes/pendencias-dono.md

## Módulos (menu → domínio)
| módulo | itens de menu | telas | arquivos | hooks locais | edges | tabelas |
|---|---|---|---|---|---|---|
| components/alerts | 0 | 0 | 9 | 6 | 0 | 5 |
| components/auth | 0 | 0 | 9 | 5 | 3 | 4 |
| components/dashboard | 0 | 0 | 19 | 47 | 6 | 9 |
| components/lalamove | 0 | 0 | 9 | 15 | 2 | 5 |
| components/layout | 0 | 0 | 24 | 287 | 21 | 58 |
| components/map | 0 | 0 | 38 | 30 | 2 | 6 |
| components/notifications | 0 | 0 | 6 | 4 | 0 | 0 |
| components/orders | 0 | 0 | 52 | 66 | 10 | 15 |
| components/ui | 0 | 0 | 72 | 18 | 0 | 4 |
| functions | 0 | 0 | 191 | 0 | 9 | 67 |
| hooks | 0 | 0 | 117 | 290 | 22 | 58 |
| hooks/advancedReports | 0 | 0 | 5 | 3 | 1 | 2 |
| integrations/supabase | 0 | 0 | 21 | 0 | 0 | 0 |
| lib | 0 | 0 | 74 | 12 | 5 | 2 |
| pages | 46 | 53 | 55 | 273 | 21 | 58 |
| pages/advancedReports | 0 | 0 | 8 | 5 | 2 | 3 |
| pages/alert-configurations | 0 | 0 | 8 | 8 | 1 | 1 |
| pages/drivers | 0 | 0 | 8 | 16 | 0 | 3 |
| pages/map-tools | 0 | 0 | 9 | 19 | 1 | 1 |
| pages/mapsSettings | 0 | 0 | 5 | 15 | 3 | 9 |
| pages/messagingSettings | 0 | 0 | 11 | 16 | 1 | 9 |
| pages/reports | 0 | 0 | 5 | 1 | 0 | 3 |
| pages/roles | 0 | 0 | 5 | 2 | 0 | 3 |
| pages/settings | 0 | 0 | 5 | 1 | 0 | 1 |
| services | 0 | 0 | 10 | 3 | 0 | 12 |
| utils | 0 | 0 | 5 | 0 | 0 | 0 |

## Rotas (url → arquivo → papel)
- `/` [tela] → src/pages/DashboardRedesigned.tsx · papel viewer
- `/*` [tela] → src/pages/NotFound.tsx · **público**
- `/alert-configurations` [tela] → src/pages/AlertConfigurationsPage.tsx · papel manager
- `/alerts` [tela] → src/pages/AlertsPage.tsx · papel operator
- `/analytics` [tela] → src/pages/AnalyticsDashboardPage.tsx · papel viewer
- `/approvals` [tela] → src/pages/ApprovalsPage.tsx · papel manager
- `/auth` [tela] → src/pages/AuthPage.tsx · **público**
- `/bitrix24` [tela] → src/pages/Bitrix24Page.tsx · papel manager · MFA
- `/cache-monitoring` [tela] → src/pages/CacheMonitoringPage.tsx · papel manager
- `/cache-status` [redirect] → **ARQUIVO NÃO RESOLVIDO** · **público**
- `/contacts` [tela] → src/pages/ContactsPage.tsx · papel operator
- `/dashboard` [redirect] → **ARQUIVO NÃO RESOLVIDO** · **público**
- `/delivery-metrics` [tela] → src/pages/DeliveryMetricsPage.tsx · papel viewer
- `/drivers` [tela] → src/pages/DriversPage.tsx · papel operator
- `/error-monitoring` [tela] → src/pages/ErrorMonitoringPage.tsx · papel manager
- `/evaluations` [tela] → src/pages/EvaluationsPage.tsx · papel operator
- `/external-data` [tela] → src/pages/ExternalDataPage.tsx · papel manager · MFA
- `/forgot-password` [tela] → src/pages/ForgotPasswordPage.tsx · **público**
- `/geo-blocking` [tela] → src/pages/GeoBlockingPage.tsx · papel admin · MFA
- `/heatmap` [tela] → src/pages/HeatmapPage.tsx · papel viewer
- `/incidents` [tela] → src/pages/IncidentsPage.tsx · papel operator
- `/ip-whitelist` [tela] → src/pages/IPWhitelistPage.tsx · papel admin · MFA
- `/job-queue` [tela] → src/pages/JobQueuePage.tsx · papel manager
- `/lalamove-operacoes` [tela] → src/pages/LalamoveOperationsPage.tsx · papel operator
- `/lalamove-quota` [tela] → src/pages/LalamoveQuotaPage.tsx · papel admin · MFA
- `/live-map` [tela] → src/pages/LiveMapPage.tsx · papel viewer
- `/map` [redirect] → **ARQUIVO NÃO RESOLVIDO** · **público**
- `/map-tools` [tela] → src/pages/MapToolsPage.tsx · papel manager
- `/metrics` [tela] → src/pages/MetricsPage.tsx · papel viewer
- `/mfa-enroll` [tela] → src/pages/MFAEnrollPage.tsx · **público**
- `/mfa-verify` [tela] → src/pages/MFAVerifyPage.tsx · **público**
- `/notification-history` [tela] → src/pages/NotificationHistoryPage.tsx · papel viewer
- `/orders` [tela] → src/pages/OrdersPage.tsx · papel operator
- `/password-reset-approvals` [tela] → src/pages/PasswordResetApprovalsPage.tsx · papel admin · MFA
- `/performance` [tela] → src/pages/PerformanceDashboardPage.tsx · papel manager
- `/permissions` [tela] → src/pages/PermissionsPage.tsx · papel admin · MFA
- `/preferences` [tela] → src/pages/UserPreferencesPage.tsx · papel viewer
- `/profile` [tela] → src/pages/ProfilePage.tsx · papel viewer
- `/rate-limiting` [tela] → src/pages/RateLimitDashboardPage.tsx · papel admin · MFA
- `/reports` [tela] → src/pages/ReportsPage.tsx · papel viewer
- `/reports/advanced` [tela] → src/pages/AdvancedReportsPage.tsx · papel viewer
- `/reset-password` [tela] → src/pages/ResetPasswordPage.tsx · **público**
- `/risk-rules` [tela] → src/pages/RiskRulesPage.tsx · papel manager · MFA
- `/roles` [tela] → src/pages/RolesPage.tsx · papel admin · MFA
- `/security` [tela] → src/pages/SecurityDashboardPage.tsx · papel admin · MFA
- `/settings` [tela] → src/pages/SettingsPage.tsx · papel manager
- `/settings/lalamove` [tela] → src/pages/LalamoveSettingsPage.tsx · papel manager · MFA
- `/settings/maps` [tela] → src/pages/MapsSettingsPage.tsx · papel manager · MFA
- `/settings/messaging` [tela] → src/pages/MessagingSettingsPage.tsx · papel admin · MFA
- `/settings/uapi` [tela] → src/pages/UAPISettingsPage.tsx · papel manager · MFA
- `/sla` [tela] → src/pages/SLADashboardPage.tsx · papel viewer
- `/slo` [tela] → src/pages/SLODashboardPage.tsx · papel manager
- `/system-health` [tela] → src/pages/SystemHealthPage.tsx · papel manager
- `/system-health-expanded` [redirect] → **ARQUIVO NÃO RESOLVIDO** · **público**
- `/telemetria` [tela] → src/pages/AdminTelemetriaPage.tsx · papel admin · MFA
- `/unauthorized` [tela] → src/pages/UnauthorizedPage.tsx · **público**
- `/webhooks` [tela] → src/pages/WebhooksPage.tsx · papel manager · MFA

## Menu (sidebar-config.ts)
- Alertas → `/alerts`
- Aprovações → `/approvals`
- Cache → `/cache-status`
- Configurações → `/settings` (papel manager)
- Dashboard → `/`
- Incidentes → `/incidents`
- Mais → `#more` — **SEM ROTA**
- Mapa ao vivo → `/map`
- Mapa ao Vivo → `/map`
- Motoristas → `/drivers`
- Pedidos → `/orders`
- Relatórios → `/reports`
- Saúde Detalhada → `/system-health-expanded`
- [Analytics] Dashboard Analytics → `/analytics`
- [Analytics] Dashboard SLA → `/sla`
- [Analytics] Ferramentas Mapa → `/map-tools` (papel manager)
- [Analytics] Mapa de Calor → `/heatmap`
- [Analytics] Métricas → `/metrics`
- [Analytics] Métricas Entregas → `/delivery-metrics`
- [Analytics] Relatórios Avançados → `/reports/advanced`
- [Integrações] Base CRM → `/external-data` (papel manager)
- [Integrações] Bitrix24 → `/bitrix24` (papel manager)
- [Integrações] Lalamove API → `/settings/lalamove` (papel manager)
- [Integrações] Mensageria → `/settings/messaging` (papel admin)
- [Integrações] Provedores de Mapa → `/settings/maps` (papel manager)
- [Integrações] UAPI Settings → `/settings/uapi` (papel manager)
- [Integrações] Webhooks → `/webhooks` (papel manager)
- [Mais] Perfil → `/profile`
- [Mais] Preferências → `/preferences`
- [Notificações] Config. Alertas → `/alert-configurations` (papel manager)
- [Notificações] Histórico → `/notification-history`
- [Operações] Avaliações → `/evaluations` (papel operator)
- [Operações] Mapa ao Vivo → `/live-map`
- [Principal] Contatos → `/contacts` (papel operator)
- [Principal] Operações Lalamove → `/lalamove-operacoes` (papel operator)
- [Segurança] Bloqueio Geo → `/geo-blocking` (papel admin)
- [Segurança] Central Segurança → `/security` (papel admin)
- [Segurança] IP Whitelist → `/ip-whitelist` (papel admin)
- [Segurança] Papéis → `/roles` (papel admin)
- [Segurança] Permissões → `/permissions` (papel admin)
- [Segurança] Reset Senha → `/password-reset-approvals` (papel admin)
- [Sistema] Cache Monitor → `/cache-monitoring` (papel manager)
- [Sistema] Cota Lalamove → `/lalamove-quota` (papel admin)
- [Sistema] Dashboard SLO → `/slo` (papel manager)
- [Sistema] Erros Runtime → `/error-monitoring` (papel manager)
- [Sistema] Fila de Jobs → `/job-queue` (papel manager)
- [Sistema] Performance → `/performance` (papel manager)
- [Sistema] Rate Limiting → `/rate-limiting` (papel admin)
- [Sistema] Regras de Risco → `/risk-rules` (papel manager)
- [Sistema] Saúde do Sistema → `/system-health` (papel manager)
- [Sistema] Telemetria BD → `/telemetria` (papel admin)

## Edge functions
- `bitrix24-oauth-callback` [Bitrix24] (verify_jwt=false) — tabelas: bitrix24_tokens; chamada por 0 arquivo(s) do front
- `bitrix24-process-queue` [Bitrix24] (verify_jwt=false) — tabelas: bitrix24_activities, bitrix24_stage_mappings, bitrix24_sync, bitrix24_tokens; chamada por 1 arquivo(s) do front
- `bitrix24-spa-sync` [Bitrix24] — tabelas: bitrix24_activities, bitrix24_spa_sync, bitrix24_stage_mappings, bitrix24_tokens, lalamove_orders, lalamove_stops, notification_messages; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `bitrix24-sync` [Bitrix24] — tabelas: bitrix24_activities, bitrix24_stage_mappings, bitrix24_sync, bitrix24_tokens, lalamove_orders; chamada por 1 arquivo(s) do front
- `check-driver-alerts` [Notificações/Alertas] (verify_jwt=false) — tabelas: active_tracking, alert_configurations, alerts; chamada por 0 arquivo(s) do front
- `check-external-api` — tabelas: ext_contatos, ext_empresas, vw_colaboradores; chamada por 3 arquivo(s) do front
- `dp-sync` — tabelas: ext_cargos, ext_colaboradores, ext_departamentos; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `escalate-alerts` [Notificações/Alertas] (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front, por SQL/cron
- `evaluate-driver` [Motoristas] (verify_jwt=false) — tabelas: alerts, driver_approval_queue, driver_evaluations, driver_incidents, drivers, lalamove_orders, rate_limit_logs, risk_rules; chamada por 3 arquivo(s) do front
- `eventos-inbox` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `external-companies` [Dados externos] — tabelas: vw_cadastros_externos; chamada por 1 arquivo(s) do front
- `external-db-bridge` [Dados externos] — tabelas: query_telemetry; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `geo-admin` — tabelas: audit_log, user_roles; chamada por 1 arquivo(s) do front
- `geo-gateway` — tabelas: alerts, geo_budget, geo_cache, geo_price_list, geo_settings, geo_usage_month, query_telemetry; chamada por 4 arquivo(s) do front
- `get-mapbox-token` [Mapbox] — tabelas: -; chamada por 3 arquivo(s) do front
- `job-worker` [Fila de jobs] — tabelas: active_tracking, alert_configurations, driver_locations, geo_defaults, lalamove_orders, lalamove_stops, notification_messages, tracking_events; chamada por 0 arquivo(s) do front, por SQL/cron
- `lalamove-api` [Lalamove API v3] — tabelas: active_tracking, alerts, drivers, lalamove_orders, lalamove_priority_fee_history, lalamove_quotations, lalamove_rate_limits, lalamove_status_history, lalamove_stop_proofs, lalamove_stops, lalamove_webhook_config, rate_limit_logs; chamada por 5 arquivo(s) do front
- `lalamove-gateway` [Lalamove API v3] — tabelas: alerts, lalamove_rate_limits; chamada por 1 arquivo(s) do front
- `lalamove-token-refresh` [Lalamove API v3] — tabelas: alerts, lalamove_uapi_sessions, lalamove_uapi_snapshot, webhook_events; chamada por 0 arquivo(s) do front, por SQL/cron
- `lalamove-uapi` [Lalamove API v3] — tabelas: lalamove_orders, lalamove_uapi_sessions, lalamove_uapi_snapshot, lalamove_uapi_statement_item, lalamove_uapi_write_queue; chamada por 3 arquivo(s) do front
- `lalamove-webhook` [Lalamove API v3] (verify_jwt=false) — tabelas: active_tracking, alerts, driver_locations, drivers, feature_flags, lalamove_order_replacements, lalamove_orders, lalamove_status_history, lalamove_stop_proofs, lalamove_stops, tracking_events, webhook_events; chamada por 2 arquivo(s) do front
- `llm-wh` [Dados externos] (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `login-guard` (verify_jwt=false) — tabelas: -; chamada por 1 arquivo(s) do front
- `mcp-query` (verify_jwt=false) — tabelas: query_telemetry; chamada por 0 arquivo(s) do front
- `mfa-session-log` — tabelas: mfa_sessions; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `new-device-alert` [Notificações/Alertas] (verify_jwt=false) — tabelas: auth_logs, new_device_alerts, user_devices; chamada por 1 arquivo(s) do front
- `passkey-login` — tabelas: user_passkeys, webauthn_challenges; chamada por 1 arquivo(s) do front
- `passkey-register` — tabelas: user_passkeys, webauthn_challenges; chamada por 1 arquivo(s) do front
- `password-reset-request` (verify_jwt=false) — tabelas: password_reset_requests; chamada por 1 arquivo(s) do front
- `rotate-tokens` [Segredos/token] — tabelas: alerts, bitrix24_tokens; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `route-analyzer` [Lovable AI (custo por token)] — tabelas: alerts, drivers, lalamove_orders, user_roles; chamada por 2 arquivo(s) do front
- `send-manual-message` — tabelas: lalamove_orders; chamada por 1 arquivo(s) do front
- `send-notification` [Notificações/Alertas] — tabelas: active_tracking, alert_configurations, alerts, alerts_sent, drivers, geo_defaults, job_queue, lalamove_orders, order_geo_events; chamada por 1 arquivo(s) do front
- `simulate-driver-movement` [Motoristas] — tabelas: active_tracking, tracking_events, user_roles; chamada por 1 arquivo(s) do front
- `singu-sync` — tabelas: ext_contatos, ext_empresas, ext_fornecedores, ext_transportadoras; chamada por 0 arquivo(s) do front — **ÓRFÃ**
- `sms-callback` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `telemetry-csp-report` (verify_jwt=false) — tabelas: -; chamada por 0 arquivo(s) do front
- `test-notification` [Notificações/Alertas] — tabelas: alert_configurations; chamada por 2 arquivo(s) do front
- `web-vitals` (verify_jwt=false) — tabelas: web_vitals; chamada por 1 arquivo(s) do front
- `zapp-callback` (verify_jwt=false) — tabelas: active_tracking, alerts, driver_incidents, drivers, lalamove_orders, lalamove_stop_proofs, lalamove_stops, notification_messages, notification_optouts, tracking_events; chamada por 0 arquivo(s) do front

## Cron jobs (pg_cron)
- `bitrix24_rotate_tokens_hourly` 5 * * * * (20261206180000_cron_rotate_tokens.sql)
- `bitrix24-process-queue-drain` */5 * * * * (20261221093000_cron_bitrix24_drain.sql)
- `check-driver-alerts` */2 * * * * (20261123190000_cron_check_driver_alerts.sql)
- `cleanup_audit_logs_daily` 45 3 * * * (20260723174804_fdc57530-908c-4784-9758-01d59f616f3b.sql)
- `cleanup_observability_logs_daily` 15 3 * * * (20270110004000_cron_observabilidade_e_rollup.sql)
- `cleanup_processing_logs_daily` 35 3 * * * (20261204140000_schedule_processing_log_cleanup.sql)
- `cleanup-old-cron-logs` 15 4 * * 0 (20260712202307_d4575c89-bdd8-439f-92bc-3d5524309049.sql)
- `cleanup-old-job-queue` 20 3 * * * (20261217180000_limpeza_fila_e_device_id.sql)
- `cleanup-old-jobs` 0 3 * * * (20251226010001_configure_pg_cron.sql)
- `cleanup-old-region-cache` 50 3 * * * (20260713110255_6aaaebe5-58db-4f07-b425-9d337432b66b.sql)
- `cleanup-processing-logs` 0 4 * * * (20251226010001_configure_pg_cron.sql)
- `cleanup-webauthn-challenges-daily` 40 3 * * * (20261217190001_agenda_limpeza_desafio_passkey.sql)
- `cotacoes-vencidas` */5 * * * * (20261217200100_cron_cotacoes_vencidas.sql)
- `daily-cleanup-tokens-and-attempts` 0 3 * * * (20260109205309_5747a020-5d75-4401-a623-b5688143f754.sql)
- `daily-cleanup-with-logging` 45 3 * * * (20260712202307_d4575c89-bdd8-439f-92bc-3d5524309049.sql)
- `dp-sync-espelho` 7 6,18 * * * (20261216090000_cron_espelhos_singu_dp.sql)
- `escalate-unacknowledged-alerts` */5 * * * * → edge escalate-alerts (20261122140000_fix_crons_dispatcher.sql)
- `geo-budget-notify` 0 */6 * * * (20261123120000_geo_budget_cron.sql)
- `geo-cache-prune` 15 3 * * * (20261122130100_geo_foundation.sql)
- `geo-jobs-refresh` 1-59/5 * * * * (20261121194500_geo_jobs_scheduler.sql)
- `lalamove_uapi_token_refresh_hourly` 17 * * * * → edge lalamove-token-refresh (20261122140000_fix_crons_dispatcher.sql)
- `lalamove-stale-order-monitor` 6-56/10 * * * * (20261221094000_cron_sync_lalamove_reconciliacao.sql)
- `lalamove-sync-active` */10 * * * * (20261221094000_cron_sync_lalamove_reconciliacao.sql)
- `limpar_desafios_de_passkey_vencidos` 40 3 * * * (20261217234500_agenda_limpeza_desafio_passkey.sql)
- `notification_messages_scrub_bodies` 25 4 * * * (20261125120000_notification_ledger.sql)
- `process-job-queue` * * * * * → edge escalate-alerts (20251226010001_configure_pg_cron.sql)
- `provision-tracking-partitions` 5 0 1 * * (20260711192431_6df39da5-eab7-41bd-8d4e-f6f7ad4e777e.sql)
- `prune-tracking-partitions` 20 0 2 * * (20260711192632_782b3feb-4233-4a31-85ae-def6a74cec82.sql)
- `refresh-cache-views` 3 * * * * (20261123110000_cron_refresh_cache_views.sql)
- `refresh-delivery-hourly-stats` 5 * * * * (20251226020000_create_materialized_views_cache.sql)
- `refresh-driver-stats-cache` */15 * * * * (20251226020000_create_materialized_views_cache.sql)
- `refresh-risk-distribution` */30 * * * * (20251226020000_create_materialized_views_cache.sql)
- `rollup-contract-version-usage` 30 0 3 * * (20270110004000_cron_observabilidade_e_rollup.sql)
- `singu-sync-espelho` 5 * * * * (20261216090000_cron_espelhos_singu_dp.sql)
- `web-vitals-retencao` 30 4 * * * (20261219093100_cron_web_vitals_retencao.sql)
- `webhook-events-retencao` 40 4 * * * (20261220090000_webhook_events_retencao.sql)
- `weekly-cleanup-cron-logs` 0 4 * * 0 (20260109205309_5747a020-5d75-4401-a623-b5688143f754.sql)

## Integrações externas
- SDKs: CSV (papaparse), Lovable Cloud, Mapbox GL, Postgres (pg, scripts), Recharts, Supabase, Web Vitals, i18next, jsPDF (export), react-query, zod, zustand
- serviços por edge: Lalamove API v3 (5), Notificações/Alertas (5), Bitrix24 (4), Dados externos (3), Motoristas (2), Fila de jobs (1), Lovable AI (custo por token) (1), Mapbox (1), Segredos/token (1)
- hosts mais citados: iecgydonctmabiijadsf.supabase.co, api.supabase.com, www.google.com, api.mapbox.com, br-uapi.lalamove.com, lalamove-v2.vercel.app, x.supabase.co, api.resend.com, fonts.googleapis.com, hello-v3.vercel.app, maps.googleapis.com, projeto.supabase.co, supabase.com, web.lalamove.com, app.test
- webhooks recebidos (verify_jwt=false): bitrix24-oauth-callback, bitrix24-process-queue, check-driver-alerts, escalate-alerts, evaluate-driver, eventos-inbox, lalamove-webhook, llm-wh, login-guard, mcp-query, new-device-alert, password-reset-request, sms-callback, telemetry-csp-report, web-vitals, zapp-callback
- env de integração (só NOMES, nunca valores): BITRIX24_CLIENT_ID, BITRIX24_CLIENT_SECRET, BITRIX24_OAUTH_STATE_SECRET, BITRIX24_WEBHOOK_URL, DP_SUPABASE_SECRET_KEY, DP_SUPABASE_SERVICE_ROLE_KEY, DP_SUPABASE_URL, EVOLUTION_API_KEY, EXTERNAL_SUPABASE_SERVICE_ROLE_KEY, EXTERNAL_SUPABASE_URL, GOOGLE_MAPS_API_KEY, LALAMOVE_API_KEY, LALAMOVE_API_SECRET, LALAMOVE_APP_VERSION, LALAMOVE_BASE_URL, LALAMOVE_ENVIRONMENT, LALAMOVE_TRUSTED_IPS, LALAMOVE_UNIFIED_PROXY_KEY, LALAMOVE_UNIFIED_PROXY_URL, LOVABLE_API_KEY, MAPBOX_ACCESS_TOKEN, MAPBOX_SERVER_TOKEN, MAPBOX_TOKENS_API_TOKEN, MAPBOX_USERNAME, PROMO_EVENTOS_WEBHOOK_SECRETS, RESEND_API_KEY, SINGU_SUPABASE_SECRET_KEY, SINGU_SUPABASE_SERVICE_ROLE_KEY, SINGU_SUPABASE_URL, SLACK_WEBHOOK_URL, SMS_WEBHOOK_SECRET, SUPABASE_ANON_KEY, SUPABASE_PROJECT_REF, SUPABASE_SERVICE_ROLE_KEY, SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY, VITE_SUPABASE_URL, ZAPP_CALLBACK_SECRET, ZAPP_CALLBACK_SECRET_PREVIOUS

## RBAC
- hierarquia: viewer=1 < operator=2 < manager=3 < admin=4
- rotas por papel: (público) (7), admin (10), manager (17), operator (7), viewer (12)
- rotas com MFA: /bitrix24, /external-data, /geo-blocking, /ip-whitelist, /lalamove-quota, /password-reset-approvals, /permissions, /rate-limiting, /risk-rules, /roles, /security, /settings/lalamove, /settings/maps, /settings/messaging, /settings/uapi, /telemetria, /webhooks
- guards: src/components/RouteLoadingGuard.tsx, src/components/auth/ProtectedRoute.tsx, src/components/orders/newOrder/GuardianSection.tsx, src/components/orders/orderDetail/GuardianIntelligenceSection.tsx
- enums de papel no banco: app_role: admin|manager|operator|viewer
- feature flags: ai_route_optimization, realtime_map_updates, driver_auto_evaluation, flag_inexistente

## Alertas (baseline.json → alertas)
- rotas_sem_arquivo: 0
- rotas_sem_protecao: 1 — ex.: /mfa-enroll
- menu_visivel_sem_acesso: 5 — ex.: Alertas -> /alerts (menu: todos; rota: operator), Aprovações -> /approvals (menu: todos; rota: manager), Incidentes -> /incidents (menu: todos; rota: operator)
- componentes_ambiguos: 0
- menu_sem_destino: 0
- edges_orfas: 6 — ex.: bitrix24-spa-sync, dp-sync, external-db-bridge
- edges_chamadas_sem_pasta: 0
- edges_sem_verify_jwt: 16 — ex.: bitrix24-oauth-callback, bitrix24-process-queue, check-driver-alerts
- tabelas_sem_rls: 0
- tabelas_usadas_sem_definicao: 0
- tabelas_com_drift_migration_vs_types: 0
- rpcs_sem_definicao: 3 — ex.: tarefas_api_atualizar, tarefas_api_listar, tarefas_processar_evento
- componentes_orfaos: 0
- componentes_com_nome_duplicado: 7 — ex.: Command, LiveIndicator, OrderCard
- scripts_orfaos: 14 — ex.: scripts/check-migrations.mjs, scripts/fix_corrupted_imports.py, scripts/fix_logs.py
- scripts_soltos_na_raiz: 10 — ex.: scripts/backup.sh, scripts/check-migrations.mjs, scripts/check-promo-tarefas.mjs
- env_usadas_nao_declaradas: 4 — ex.: DEV, PROD, VITE_GOOGLE_MAPS_BROWSER_KEY
- ciclos_de_import: 3
- possiveis_segredos_no_codigo: 0

## Grafo de código (graphify)
- 15208 nós · 34645 arestas · 1001 comunidades · grafo do commit `b2454606`
- comunidades maiores: cn (249), lucide-react (210), icones-lucide.tsx (197), react (195), contract.ts (188), vitest (187), NewOrderDialog (163), @tanstack/react-query (156), EvaluationsPage.tsx (145), ref_node_fs (127), ref_node_url (125), button.tsx (119)
- símbolos mais chamados: cn() (src/lib/utils.ts), q() (scripts/supabase_snapshot/snapshot.py), useAuth() (src/hooks/useAuth.tsx), usePermissions() (src/hooks/usePermissions.ts), GeoProviderError (supabase/functions/geo-gateway/providers/types.ts), useSearchParamsState() (src/hooks/useSearchParamsState.ts), .collect() (scripts/supabase_snapshot/test_snapshot.py), excluded_sql() (scripts/supabase_snapshot/snapshot.py), formatCurrency() (src/lib/format.ts), jsonResponse() (supabase/functions/_shared/contract.ts), rotaPorPath() (src/routes/route-config.ts), internalLogger() (supabase/functions/job-worker/index.ts)

## Hotspots (arquivos mais alterados, 90 dias)
- docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv (182)
- inventario/estado/rotas.json (38)
- supabase/functions/lalamove-api/index.ts (22)
- supabase/migrations-ledger.txt (22)
- src/components/layout/AppLayout.tsx (14)
- src/components/layout/Sidebar.tsx (13)
- src/components/layout/Header.tsx (12)
- src/components/layout/MobileBottomNav.tsx (12)
- src/components/ui/smart-breadcrumbs.tsx (12)
- docs/ci/MATRIZ_EDGE_TABELA.md (11)
- src/components/layout/MobileSidebar.tsx (10)
- src/routes/route-config.ts (10)
- supabase/functions/lalamove-uapi/index.ts (10)
- docs/agentes/github-ci.md (9)
- supabase/functions/send-notification/index.ts (9)

## Workflows
- `apply-migrations.yml` — Apply Migrations (manual) (workflow_dispatch)
- `backup-diario.yml` — Backup diario do banco (schedule, workflow_dispatch; cron 17 5 * * *)
- `ci.yml` — CI/CD (pull_request, push)
- `contexto.yml` — Contexto para agentes de IA (diário) (push, schedule, workflow_dispatch; cron 3 6 * * *)
- `deploy-edges.yml` — Deploy Edge Functions (push, workflow_dispatch)
- `e2e-autenticado.yml` — E2E autenticado por papel (push, workflow_dispatch)
- `inventario-estado-semanal.yml` — Inventário do estado real (semanal) (schedule, workflow_dispatch; cron 37 9 * * 1)
- `kpi-actions.yml` — KPI do GitHub Actions (semanal) (schedule, workflow_dispatch; cron 23 8 * * 1)
- `migrations-pendentes.yml` — Migrations pendentes (aviso no merge) (push, workflow_dispatch)
- `restore-drill.yml` — Restore drill mensal (schedule, workflow_dispatch; cron 47 5 1 * *)

## Scripts npm
- `dev`: `vite`
- `build`: `vite build`
- `build:dev`: `vite build --mode development`
- `lint`: `eslint .`
- `lint:i18n`: `node scripts/ci/check-i18n-parity.mjs`
- `lint:a11y`: `node scripts/ci/a11y-button-name-ratchet.mjs`
- `preview`: `vite preview`
- `test`: `vitest run`
- `test:coverage`: `vitest run --coverage`
- `test:e2e`: `playwright test`
- `test:e2e:ui`: `playwright test --ui`
- `test:e2e:report`: `playwright show-report`
- `seed`: `tsx scripts/seed-database.ts`
- `graph:setup`: `bash scripts/graphify/setup.sh`
- `graph:update`: `graphify update .`
- `prepare`: `node scripts/ci/install-git-hooks.mjs`

## Comandos de verificação
- unit: npx vitest run <caminho>
- typecheck: npx tsc --noEmit -p tsconfig.app.json
- lint: npx eslint <arquivos>
- e2e: npx playwright test
- edges: deno test --allow-net --allow-env supabase/functions/_shared/contract.test.ts supabase/functions/lalamove-webhook/security.test.ts
- guards: node --test scripts/ci/*.unit.mjs

## Documentos (raiz e docs/)
- `.github/PULL_REQUEST_TEMPLATE.md` (35 linhas)
- `AGENTS.md` — AGENTS.md — Lalamove V2 (162 linhas)
- `CHANGELOG.md` — Changelog (490 linhas)
- `CLAUDE.md` (2 linhas)
- `README.md` — 🚀 Lalamove Intelligence (1407 linhas)
- `SECURITY_CHECKLIST.md` — Security Checklist - Lalamove Guardian (102 linhas)
- `docs/ACHADO_GATEWAY_PROXY_2026-11.md` — Achado: o `lalamove-gateway` aponta para um proxy que não existe (48 linhas)
- `docs/ANALISE_EXAUSTIVA_E_PLANO_INTEGRACAO_2026-11-21.md` — Lalamove V2 — Análise Exaustiva e Plano de Integração Completo (709 linhas)
- `docs/API_CONTRACTS.md` — 📑 Contratos de API — Webhooks & Edge Functions (296 linhas)
- `docs/API_REFERENCE.md` — 📘 API Reference - Lalamove Guardian (950 linhas)
- `docs/ARCHITECTURE.md` — 🏗️ Arquitetura - Lalamove Guardian (976 linhas)
- `docs/AUDITORIA_PRS_FECHADAS_2026-11.md` — Auditoria das PRs fechadas sem merge — 2026-11-21 (byte a byte) (67 linhas)
- `docs/AUDITORIA_TECNICA_2026-09.md` — 🔬 Auditoria Técnica — Lalamove V2 (223 linhas)
- `docs/BACKUP_E_RESTORE.md` — Backup e restore do banco (83 linhas)
- `docs/CACHE_SYSTEM.md` — 📊 Sistema de Cache - Materialized Views (52 linhas)
- `docs/CONTRIBUTING.md` — 🤝 Contributing - Lalamove Guardian (110 linhas)
- `docs/CRON_JOBS.md` — ⏱️ Cron Jobs & Rotinas de Manutenção (181 linhas)
- `docs/DATA_DICTIONARY.md` — 📖 Dicionário de Dados — Lalamove Intelligence (100 linhas)
- `docs/DEPLOYMENT.md` — 🚀 Deployment - Lalamove Guardian (153 linhas)
- `docs/EDGE_DEPLOY_PIPELINE.md` — Pipeline de deploy das edge functions — 2026-11 (75 linhas)
- `docs/FUNCIONALIDADES_E_FERRAMENTAS.md` — 📋 Levantamento Completo de Funcionalidades e Ferramentas (725 linhas)
- `docs/GEO_CONTRACT.md` — Contrato de dados do motor geo (312 linhas)
- `docs/GEO_PENDENCIAS.md` — O que ficou desligado ou para depois (47 linhas)
- `docs/GEO_PROVIDERS.md` — Como adicionar um provedor de mapa (HERE, TomTom, …) (59 linhas)
- `docs/GOOGLE_MAPS.md` — Google Maps na Lalamove V2 (157 linhas)
- `docs/JOB_QUEUE_SYSTEM.md` — 📦 Sistema de Filas Assíncronas - Job Queue (545 linhas)
- `docs/LALAMOVE_API_V3.md` — Lalamove API v3 — Documentação Técnica Completa (Brasil) (653 linhas)
- `docs/LALAMOVE_FAILURE_SIMULATION.md` — Simulação exaustiva de cenários de falha — Lalamove (v3 + UAPI) (70 linhas)
- `docs/LALAMOVE_MASTER_ANALYSIS.md` — 🔬 Lalamove — Análise Mestra e Roteiro de Evolução (482 linhas)
- `docs/LALAMOVE_SCORECARD.md` — Scorecard de Conformidade Lalamove — 22 dimensões (45 linhas)
- `docs/LEVANTAMENTO_COMPLETO_FUNCIONALIDADES.md` — 📋 Levantamento Completo e Exaustivo de Funcionalidades (926 linhas)
- `docs/LGPD_MENSAGERIA.md` — LGPD na mensageria (etapa 142) (71 linhas)
- `docs/LGPD_SISTEMA.md` — LGPD — inventário do sistema inteiro (item 101) (136 linhas)
- `docs/LOGGING_AND_HEALTH.md` — 📊 Logging & Health Checks (342 linhas)
- `docs/MAPBOX.md` — MAPBOX — Inventário e Referência (21/11/2026 · atualizado em 19/12/2026) (306 linhas)
- `docs/MIGRATION_RECONCILIATION_2026-11.md` — Reconciliação ledger × schema × repo — 2026-11-21 (70 linhas)
- `docs/PLANO_ESTADO_LALAMOVE_V2_2026-11-21.md` — Lalamove V2 — estado da sessão de 21/11/2026 (continuidade) (197 linhas)
- `docs/QUEUE_SYSTEM.md` — 🔄 Sistema de Filas Assíncronas (612 linhas)
- `docs/RUNBOOK_GOOGLE_MAPS.md` — RUNBOOK — Google Maps Platform (operação) (136 linhas)
- `docs/RUNBOOK_LALAMOVE.md` — Runbook — Integração Lalamove (v3 REST + UAPI) (215 linhas)
- `docs/RUNBOOK_MAPBOX.md` — RUNBOOK — Mapbox (operação) (78 linhas)
- `docs/SCREENING_SYSTEM.md` — 🔍 Sistema de Screening - Lalamove Guardian (717 linhas)
- `docs/SECURITY.md` — ðŸ”’ Security - Lalamove Guardian (149 linhas)
- `docs/TROUBLESHOOTING.md` — 🔧 Troubleshooting - Lalamove Guardian (178 linhas)
- `docs/UX_QUERY_PARAMS.md` — Contrato de query params de tela (UX-145, UX-147, UX-148, UX-149, UX-151) (118 linhas)
- `docs/WEBHOOK_HANDLER.md` — 📡 Webhook Handler - Lalamove Guardian (152 linhas)
- `docs/audit_report.md` — 🏆 Relatório de Auditoria Enterprise - Lalamove Guardian (132 linhas)
- `docs/revisao-seguranca-mensageria.md` — Revisão de segurança da mensageria (etapa 143) (75 linhas)
- subpastas de docs/: docs/auditorias (22), docs/pendencias (22), docs/agentes (10), docs/planos (7), docs/adr (6), docs/qa (6), docs/ci (3), docs/backups (2), docs/contexto (2), docs/integracoes (2)
- CHANGELOG topo: [1.6.0] - 2026-11-22

## Últimos commits
- 2026-12-21 `b245460` feat(saude): cadastros externos (Singu) substituem Bitrix24 no painel e no gate (#1663)
- 2026-12-21 `30bf12a` feat(alertas): canal Zapp colaborador (DP) substitui tarefa Bitrix24 no despacho (#1662)
- 2026-12-21 `05a55d8` feat(eventos): Lalamove publica corrida.status na malha ao mudar de estado (#1661)
- 2026-12-20 `840caf9` feat(eventos): Lalamove recebe eventos da malha do ecossistema (#1658)
- 2026-12-19 `abf1614` fix(ci): bundle-budget reconhece chunk cujo hash contem hifen (#1640)
- 2026-12-19 `e5547f0` chore(migrations): ledger igual a producao e arquivos com o nome do ledger (#1647)
- 2026-12-19 `92a8535` fix(ci): tira baseline obsoleta de tipos e tipo da view driver_stats_cache (item 785) (#1652)
- 2026-12-19 `95405ed` chore(lint): trava max-len de 400 caracteres em src (item 227) (#1657)
- 2026-12-19 `a6523e7` chore(estilo): reformatar as 18 linhas com 400+ caracteres em src (item 227) (#1656)
- 2026-12-19 `4efa9f0` fix(e2e): novo pedido percorre os 4 passos do wizard antes de cotar (#1654)
- 2026-12-19 `ff322b5` fix(edge): usa WebCrypto nativo no webhook em vez do std/crypto com wasm (#1653)
- 2026-12-19 `00f6208` fix(a11y): marca icone decorativo do lucide com aria-hidden (item 218) (#1650)
- 2026-12-19 `c1f6fe9` feat(zapp): envia localizacao, contato e escolha e le mensagem e saude no canal (itens 518/529/530/690/534) (#1649)
- 2026-12-19 `37608f5` feat(zapp): header X-Api-Version enviado, aceito e travado no contrato (item 689) (#1588)
- 2026-12-19 `d8276c0` ci(workflows): liga os guardas offline e o KPI semanal do Actions (item 870) (#1582)

## Arquivos deste diretório
- `docs/contexto/codigo/rotas.json`
- `docs/contexto/codigo/modulos.json`
- `docs/contexto/codigo/componentes.json`
- `docs/contexto/codigo/hooks.json`
- `docs/contexto/codigo/edge-functions.json`
- `docs/contexto/codigo/banco.json`
- `docs/contexto/codigo/rbac.json`
- `docs/contexto/codigo/ferramentas.json`
- `docs/contexto/codigo/scripts.json`
- `docs/contexto/codigo/testes.json`
- `docs/contexto/codigo/logica.json`
- `docs/contexto/codigo/grafo.json`
- `docs/contexto/codigo/grafo-arestas.json`
- `docs/contexto/codigo/convencoes.json`
- `docs/contexto/codigo/grafo-graphify.json`
- `docs/contexto/codigo/baseline.json`
- `docs/contexto/codigo/manifest.json` (commit, data, hashes, erros — único arquivo com data/hora)
