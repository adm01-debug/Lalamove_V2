# C — Auditoria de banco (Postgres/Supabase) — Lalamove V2 — 2026-12-05

Escopo: somente leitura. Fonte = `supabase/migrations/*.sql` (232 arquivos, ordem de nome, sem `_superseded/`) + `src/integrations/supabase/types.ts`.
Sem acesso ao banco `iecgydonctmabiijadsf`: toda afirmação sobre produção vem de docs do repo (PENDENCIAS_DOCS_X_REALIDADE_2026-12-05.md, cabeçalhos de migration que citam pg_policies/pg_proc) ou é marcada **NÃO VERIFICADO**.
"Replay" = aplicar a cadeia do zero (`supabase start`, CI E2E, reconstrução de desastre). Desde a PR #758 (fac956c, 05/12) a cadeia aplica do zero, então os defeitos de replay passaram a ser reais em ambiente novo.

**Aviso de método:** `types.ts` NÃO é espelho confiável da produção. Ele é editado à mão (commit 15c3a88 inseriu `admin_*` fora da ordem alfabética e no estilo `Record<PropertyKey, never>`) e está desatualizado (ver §2).

**Fato da memória do usuário (não do repo):** em 28/11/2026 o dono disse que o Bitrix24 vai sair do ecossistema. Por isso os artefatos Bitrix aparecem só como candidatos a descomissionar, sem proposta de endurecimento.

## Inventário (estado final da cadeia de migrations)

| Objeto | Qtde | Observação |
|---|---|---|
| Tabelas base | 77 | todas com RLS habilitado |
| Partições (`tracking_events`) | 3 | y2026m05, y2026m06, default; as demais são criadas por cron |
| Tabelas em types.ts | 73 base + 10 partições | |
| Policies | 249 | |
| Tabelas com RLS e sem policy | 3 | `lalamove_uapi_sessions`, `geo_cache`, `lalamove_uapi_statement_item`; acesso só por service_role, intencional |
| Funções em `public` | 101 | 74 são SECURITY DEFINER |
| Funções em types.ts | 71 | |
| Triggers | 37 | |
| Views / MVs | 12 | 3 views de máscara, 3 MVs de cache legadas, `driver_stats_cache` (nova), `geo_usage_month`, `cache_status`, `job_queue_stats`, `cron_job_run_history`, outras legadas |
| Enums | 11 | valores batem com types.ts |
| FKs | 51 | 51/51 têm índice ou unique cobrindo |
| Índices vivos | 207 | |
| Crons no fim do replay | 22 (23 se `dispatcher_key` existir no vault) | produção tem 18 (PENDENCIAS:15) |
| Extensões criadas | pg_cron, pg_trgm | pg_net e vault são usados mas nunca criados |
| Storage | 0 buckets, 0 policies em `storage.objects` | nenhum uso no código; não se aplica |

- **Crons no fim do replay:**
  - Fila e limpeza: process-job-queue, cleanup-old-jobs, cleanup-processing-logs, cleanup_processing_logs_daily, daily-cleanup-with-logging, cleanup-old-cron-logs, cleanup-old-region-cache, cleanup_audit_logs_daily.
  - Cache: refresh-driver-stats-cache, refresh-delivery-hourly-stats, refresh-risk-distribution, refresh-cache-views.
  - Partições: provision-tracking-partitions, prune-tracking-partitions.
  - Geo: geo-jobs-refresh, geo-cache-prune, geo-budget-notify.
  - Outros: escalate-unacknowledged-alerts, lalamove_uapi_token_refresh_hourly, notification_messages_scrub_bodies, check-driver-alerts (condicional), bitrix24_rotate_tokens_hourly.
- **Desagendados pela própria cadeia:** daily-cleanup-tokens-and-attempts e weekly-cleanup-cron-logs (20261204200000).

---

## 1. Tabelas, RLS e policies

- **[alta] [implementado_com_falha] O replay recria a policy "Authenticated full access" (FOR ALL TO authenticated, USING true) em até 13 tabelas (só as que existem nesse ponto do replay)**
  - Evidência: 20260828000003_comprehensive_rls_fix.sql:45-76 (laço DO). A lista do laço tem 13 nomes, entre eles: notification_history, webhook_events, risk_rules, system_logs, audit_log, job_queue, auth_logs, feature_flags.
  - :81-84 faz `GRANT ALL ON ALL TABLES` para authenticated e anon. O revoke de anon (20260902000000) só cobre tabelas e sequences.
  - Até a PR #758, o laço abortava com 42702. A PR renomeou a variável, e agora o laço executa no replay.
  - Nenhuma migration posterior faz `DROP POLICY "Authenticated full access %"`. Produção não tem essas policies (SC-14, PENDENCIAS:783-785), então é só drift no replay.
  - Falta: migration que derrube as policies pelo prefixo em laço, mais um teste de replay que falhe se existir policy `true` para authenticated fora da lista permitida.
  - (novo)
- **[alta] [implementado_com_falha] As migrations de correção de audit_log e job_queue não cobrem a policy ALL**
  - Evidência: 20261126190000_audit_log_policies_restritas.sql:48-62 só verifica cmd INSERT/SELECT com roles public/anon, então não enxerga cmd=ALL para authenticated. 20261203235000 derruba só 4 policies por nome.
  - Consequência: no replay, audit_log e job_queue continuam abertos para qualquer usuário logado.
  - Falta: incluir `cmd='ALL'` e `roles @> '{authenticated}'` na verificação.
  - (novo; o parecer do revisor em docs/qa/04-PLANO.md:546 previu isso, mas o fix não incorporou)
- **[alta] [implementado_com_falha] has_role tem EXECUTE para authenticated em produção sem migration que conceda; no replay, todas as policies com has_role falham**
  - Evidência:
    - 20260715164406:5 revoga `has_role(uuid,app_role)` de authenticated. Nenhuma migration posterior concede de novo (grep de `GRANT EXECUTE ... has_role` após 20260715 retorna vazio).
    - 20261203190000:8-10 registra que produção tem EXECUTE para authenticated, "conferido em pg_proc".
  - Consequência: num banco novo, toda policy com has_role (a maioria das 249) dá "permission denied for function has_role". Quebra RBAC, E2E e reconstrução de desastre.
  - Falta: migration `GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated`, que só alinha o repo à produção.
  - (novo)
- **[media] [implementado_com_falha] A policy geo_usage_read_manager chama has_permission, revogado de authenticated**
  - Evidência: 20261123190002_geo_maps_permissions.sql:37-42 contra 20260715164406:6 (revoke), sem re-grant posterior.
  - Postgres checa EXECUTE na inicialização da expressão, então o OR não salva. A view `geo_usage_month` é security_invoker e é lida em src/hooks/useGeoAdmin.ts:176 (tela Mapas & Custos).
  - Produção: NÃO VERIFICADO. Não há registro de pg_proc para has_permission.
  - Falta: GRANT EXECUTE de has_permission para authenticated, ou policy sem has_permission.
  - (novo)
- **[baixa] [implementado_com_falha] As policies de escrita de user_roles chamam is_aal2, revogado de authenticated**
  - Evidência: 20260715164406:7.
  - O contorno via RPC já existe (20261203190000), mas as policies continuam lá e falham.
  - Falta: dropar as policies mortas ou trocar por current_aal2().
  - (já catalogado em parte: a migration 20261203190000 documenta; a limpeza é nova)
- **[baixa] [iniciado_abandonado] A policy "Public can view alert configs" (anon, SELECT, true) nunca é removida no repo**
  - Evidência: 20260828000001_seed_fix_rls.sql:111. 20261122150000 só derruba a de INSERT.
  - Produção não tem `Public can%`, então é drift de replay.
  - (novo)
- **[baixa] [codigo_morto] Tabelas sem uso no código**
  - Evidência:
    - email_verifications.
    - password_reset_tokens, cujas funções is_token_valid e use_reset_token não têm chamador.
    - security_test_logs, junto com run_rls_security_audit e test_rls_policies.
    - system_logs (ausente em produção, PENDENCIAS:120).
  - (novo; saved_filters já catalogado: AT-21; lalamove_webhook_config já catalogado: PENDENCIAS:2102)
- **[baixa] [codigo_morto] Tabelas bitrix24_* (5), o trigger `on_order_status_change_sync_bitrix24` (20251224183135:39) e o cron `bitrix24_rotate_tokens_hourly` (20261206180000:37)**
  - Candidatos a descomissionar, pela saída do Bitrix registrada na memória do usuário.
  - (bitrix24_spa_sync já catalogado: AI-1.7; o resto é novo)
- **Código chamando tabela, RPC ou edge inexistente:** nenhum caso. `suppliers` e `supplier_branches` vêm de banco externo, via edge `external-companies`.

## 2. Divergência types.ts × migrations

- **[media] [implementado_com_falha] types.ts editado à mão e desatualizado**
  - Faltam as tabelas `lalamove_uapi_snapshot` (usada pelas edges lalamove-uapi e lalamove-token-refresh; existe em produção, PENDENCIAS:562) e `lalamove_uapi_statement_item`.
  - Falta a coluna `geo_budget.blocked_warned_month` (20261123120000:39).
  - Faltam as funções geo_budget_notify_if_needed, invoke_edge, current_aal2 e outras.
  - Falta: regenerar com `supabase gen types` contra produção e travar edição manual na CI (diff do arquivo gerado).
  - (novo)
- **[baixa]** `mcp_exec` e `mcp_exec_many` estão em types.ts, mas nenhuma migration cria essas funções. (já catalogado: AT-27)
- **[baixa]** saved_filters e system_logs existem nas migrations mas não em types.ts nem em produção. (já catalogado: PENDENCIAS:120 e AT-21)

## 3. Funções

- **[critica, só no replay] [implementado_com_falha] pause_cron_job / resume_cron_job: SECURITY DEFINER, sem search_path, sem checagem de papel, sem REVOKE**
  - Evidência: 20251226010001_configure_pg_cron.sql:150-182.
  - `resume_cron_job(p_job_name, p_schedule, p_command)` chama `cron.schedule` com comando arbitrário. Qualquer authenticated (EXECUTE padrão para PUBLIC) agenda SQL que roda como postgres. Isso é escalada total.
  - O arquivo está fora do ledger de produção (AUDITORIA_LEDGER_MIGRATIONS_2026-11.md) e as funções não estão em types.ts. Em produção: NÃO VERIFICADO.
  - Com a PR #758 o arquivo aplica no replay.
  - Falta: DROP das duas funções, ou REVOKE de PUBLIC/anon/authenticated mais `SET search_path`.
  - (novo)
- **[baixa] [implementado_com_falha] SECURITY DEFINER sem search_path e sem REVOKE**
  - cleanup_old_system_logs (20251226000001:26).
  - get_current_user_role (20260828000003:29).
  - Elas não estão na lista de 16 de 20261126230000.
  - (novo)
- **[baixa] [codigo_morto] Funções sem chamador** (src, edges, cron, trigger ou policy):
  - Fila: get_queue_statistics, get_queue_stats, cancel_job.
  - Cron: get_cron_jobs_status, pause_cron_job, resume_cron_job.
  - Login: check_login_lockout e record_failed_login (v1, substituídas pela v2).
  - Papéis: get_user_roles, get_current_user_role.
  - Cache legado: get_driver_stats, get_top_drivers, get_hourly_stats, get_risk_distribution, refresh_all_caches.
  - Segurança e tokens: test_rls_policies, run_rls_security_audit, is_token_valid, use_reset_token, cleanup_old_system_logs.
  - (novo; monitor_queue_health já catalogado: DT-14; is_ip_blocked/is_ip_whitelisted/is_country_blocked já catalogados: PENDENCIAS:837; notification_status_transition_allowed já catalogado: PENDENCIAS:481; log_mfa_session já catalogado)
- **process_job_queue:** a versão final (20261123160000:85-96) ainda usa CTE sem `attempts + 1`. (já catalogado: QA-061)
- **geo_evaluate_tracking:** sem 'PENDING' nas 3 definições. (já catalogado: QA-126)
- **get_pending_escalations:** a correção está no repo (20261121193000) e falta em produção. (já catalogado: P-15)

## 4. Triggers

- **[baixa] [implementado_com_falha] Triggers duplicados no replay**
  - Em job_queue: `trigger_job_queue_updated_at` (20251226000003:81) e `trigger_update_job_queue_updated_at` (20261122120200:71).
  - saved_filters tem 2 triggers de updated_at.
  - (novo)
- **[baixa] [nao_implementado] Tabelas com updated_at e sem trigger**
  - Tabelas: geo_blocks, lalamove_uapi_sessions, lalamove_webhook_config, bitrix24_spa_sync, geo_price_list, geo_usage, messaging_settings, message_templates, notification_routes, messaging_usage, lalamove_uapi_snapshot.
  - O front grava updated_at com o relógio do cliente (src/hooks/useMessaging.ts:86,153).
  - Falta: trigger `update_updated_at_column` nessas tabelas.
  - (novo)

## 5. Cron jobs

- **[media] [nao_implementado] Crons em produção sem migration: cleanup_observability_logs_daily (15 3 \* \* \*) e rollup-contract-version-usage (30 0 3 \* \*)**
  - Evidência: 20261204140000:5-6 diz que "já estão agendados". Nenhum `cron.schedule` com esses nomes existe no repo.
  - Consequência: um ambiente novo não poda os logs de observabilidade nem faz o rollup.
  - (novo; DT-08 cobre só a divergência de documentação)
- **[media] [implementado_com_falha] O replay ressuscita crons e MVs legados que produção não tem**
  - Crons: refresh-driver-stats-cache, refresh-delivery-hourly-stats, refresh-risk-distribution (20251226020000:358/365/372).
  - MVs: delivery_hourly_stats_cache, risk_level_distribution_cache, mais as funções get_* (docs/CRON_JOBS.md:45-47 confirma ausência em produção).
  - (novo)
- **[baixa] [implementado_com_falha] Cron duplicado no replay**
  - `cleanup-processing-logs` (0 4, 20251226010001:331) e `cleanup_processing_logs_daily` (35 3, 20261204140000:16) chamam a mesma limpeza.
  - 20261204200000 deduplicou outros pares, mas não este.
  - (novo)
- **[media] [implementado_com_falha] Migrations com data futura**
  - 20261206090000, 20261206180000 e 20261207090000 foram commitadas em 04-05/12.
  - 20261206180000:6 cita `20261206170000_tokens_sincronizados`, que não existe.
  - Risco: uma migration criada hoje ordena antes dessas e o `db push` recusa ou aplica fora de ordem.
  - (novo)

## 6. Views e materialized views

- **[media] [implementado_com_falha] driver_stats_cache fica com formato legado no replay**
  - 20261122090000_cache_system_backend.sql:20 usa `CREATE MATERIALIZED VIEW IF NOT EXISTS`. Como 20251226020000:15 já criou a MV com colunas name/status/is_whitelist, a nova definição é ignorada.
  - O front (src/hooks/useCachedStats.ts:98) e types.ts:4166-4186 esperam driver_name, driver_status e is_whitelisted. No replay, a tela de cache quebra.
  - Falta: `DROP MATERIALIZED VIEW IF EXISTS` antes do CREATE.
  - (novo)
- **[media] [codigo_morto] Views de máscara de PII sem consumidor**
  - orders_safe_view, orders_operator_view e drivers_safe_view (20260315204037) mascaram customer_phone e phone para quem não é admin. Nenhuma referência em src/ nem nas edges.
  - As policies 20260306010037 e 20260315222201 dão SELECT de linha inteira em lalamove_orders e drivers para operator e viewer. Resultado: operator e viewer veem telefone.
  - Falta: decidir entre apontar o front para as views (e restringir a tabela) ou apagar as views.
  - (novo)
- **[baixa] [implementado_com_falha] Views sem security_invoker no replay**
  - job_queue_stats (20251226000003:364) e cron_job_run_history (20251226010001:188).
  - (novo; cache_status já catalogado: AI-B37)

## 7. Enums

- **[media] [implementado_com_falha] A importação UAPI grava 'CANCELED' num enum que só tem 'CANCELLED'**
  - supabase/functions/lalamove-uapi/import-status.ts:14 mapeia `3: 'CANCELED'`. lalamove-uapi/index.ts:676-698 faz insert e update em `lalamove_orders.status` (enum order_status, types.ts:1958).
  - Consequência: pedido cancelado importado dá erro 22P02 e não entra.
  - (novo)
- Os 11 enums batem entre migrations e types.ts. order_status tem: PENDING, MATCHED, ON_GOING, PICKED_UP, COMPLETED, CANCELLED, REJECTED, EXPIRED, QUOTED, ASSIGNING_DRIVER, DELIVERING.

## 8. Constraints e índices

- **[baixa] [nao_implementado] Colunas de status e tipo em text sem CHECK**
  - alerts_sent.status e alerts_sent.channel (20251224143803:237).
  - alert_configurations.channel (:252).
  - active_tracking.tracking_status.
  - lalamove_orders.internal_status e lalamove_orders.lalamove_status.
  - drivers.risk_level e driver_evaluations.risk_level.
  - lalamove_stop_proofs.delivery_code_status.
  - runtime_error_logs.severity e query_telemetry.severity.
  - (novo)
- FKs: as 51 estão indexadas. Nenhum achado.

## 9. Extensões e GRANTs

- **[baixa] [nao_implementado] pg_net e vault usados sem `CREATE EXTENSION`**
  - Usos: invoke_edge (`net.http_post`) e vault.decrypted_secrets.
  - No Supabase Cloud as duas vêm instaladas; num Postgres puro o replay falha.
  - (novo)
- **[alta]** GRANTs de has_role e has_permission: ver §1.
- O `GRANT ALL ON ALL TABLES TO anon` (20260828000003:81-84) é coberto para tabelas por 20260902000000, mas não para funções. O EXECUTE padrão de PUBLIC em SECURITY DEFINER só foi tratado caso a caso (20261126220000, 20261126230000).

## 10. Storage

- Nenhum bucket, nenhuma policy em storage.objects e nenhum uso de `supabase.storage` no código. Não se aplica.

## 11. Particionamento e retenção

- tracking_events é particionada (20260516114956). O cron de provisão (`5 0 1 * *`) e o de poda (`20 0 2 * *`, mantém 6 meses) estão no repo.
- **[baixa] [implementado_com_falha] Policy genérica por partição**
  - Cada partição criada por `ensure_tracking_events_partition` (:59-62) recebe policy `auth.role()='authenticated'`. Acesso direto à partição ignora o recorte do pai.
  - (novo)
- O particionamento de driver_locations previsto no ADR 002 nunca foi feito. (já catalogado: DT-18)
- **Retenção:** system_logs, processing_log e observability têm limpeza; no replay faltam os crons de observabilidade (ver §5).
