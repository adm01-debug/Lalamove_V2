# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 171.9 MB |
| schema public | 105.1 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.ext_empresas | ~59.3k | 40.8 MB | 25.3 MB | 15.5 MB | ~140 | ~120 | ~19.4M | 2026-12-30 |
| public.lalamove_rate_limits | ~27.3k | 16.3 MB | 10.3 MB | 6.0 MB | 0 | ~100 | ~20 | 2026-12-16 |
| public.lalamove_uapi_statement_item | ~11.6k | 10.7 MB | 6.4 MB | 4.2 MB | ~850 | ~40 | ~293.1k | 2026-12-29 |
| public.ext_contatos | ~25.3k | 8.4 MB | 5.9 MB | 2.4 MB | ~20 | ~60 | ~9.2M | 2026-12-30 |
| public.query_telemetry | ~12.6k | 7.0 MB | 1.9 MB | 5.1 MB | 0 | ~170 | ~120 | 2026-12-26 |
| public.job_queue_processing_log | ~10.1k | 3.9 MB | 2.3 MB | 1.6 MB | ~1.4k | ~40 | ~40 | 2026-12-29 |
| public.job_queue | ~2.3k | 3.7 MB | 2.7 MB | 968.0 KB | 4 | ~180 | ~170.3k | 2026-12-30 |
| public.alerts | ~1.8k | 1.7 MB | 1.0 MB | 672.0 KB | ~90 | ~3.1k | ~184.2k | 2026-12-27 |
| public.cache_refresh_log | ~2.7k | 1.5 MB | 928.0 KB | 584.0 KB | ~280 | ~90 | ~2.8k | 2026-12-26 |
| public.web_vitals | ~5.1k | 1.4 MB | 728.0 KB | 680.0 KB | 0 | ~40 | ~30 | 2026-12-23 |
| public.lalamove_uapi_snapshot | ~600 | 1.4 MB | 1000.0 KB | 160.0 KB | ~100 | ~1.4k | ~30k | 2026-12-30 |
| public.geo_cache | 2 | 752.0 KB | 48.0 KB | 256.0 KB | ~40 | ~120 | ~6k | 2026-12-27 |
| public.webhook_events | ~680 | 568.0 KB | 304.0 KB | 232.0 KB | ~90 | ~260 | ~860 |  |
| public.ext_fornecedores | ~1.9k | 464.0 KB | 280.0 KB | 144.0 KB | 0 | ~30 | ~636k | 2026-12-30 |
| public.active_tracking | ~20 | 416.0 KB | 112.0 KB | 56.0 KB | ~40 | ~5.2k | ~56.2k | 2026-11-23 |
| public.contract_version_usage | ~480 | 344.0 KB | 104.0 KB | 200.0 KB | ~120 | ~50 | ~114.5k | 2026-12-30 |
| public.lalamove_orders | ~50 | 320.0 KB | 72.0 KB | 208.0 KB | 2 | ~34.2k | ~69.4k | 2026-12-17 |
| public.tracking_events_y2026m08 | ~220 | 184.0 KB | 40.0 KB | 112.0 KB | 0 | ~110 | 2 |  |
| public.driver_approval_queue | 0 | 160.0 KB | 8.0 KB | 144.0 KB | ~20 | ~297.3k | ~3.7k |  |
| public.runtime_error_logs | 7 | 160.0 KB | 16.0 KB | 112.0 KB | 7 | ~220 | ~70 |  |
| public.contacts | ~30 | 144.0 KB | 8.0 KB | 128.0 KB | 2 | ~520 | ~70 |  |
| public.audit_log | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | 6 | ~60 | ~20 |  |
| public.ext_transportadoras | ~390 | 128.0 KB | 48.0 KB | 40.0 KB | 0 | ~40 | ~176.6k | 2026-12-30 |
| public.message_templates | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | 0 | ~80 | ~40 |  |
| public.tracking_events_y2027m02 | 0 | 128.0 KB | 0 B | 120.0 KB | 0 | ~60 | 0 |  |
| public.alert_dedup | ~10 | 112.0 KB | 8.0 KB | 64.0 KB | ~10 | ~10k | ~140 | 2026-12-30 |
| public.driver_evaluations | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 2 | ~80 | 1 |  |
| public.drivers | ~20 | 112.0 KB | 8.0 KB | 96.0 KB | 5 | ~22.5k | ~30.9k |  |
| public.alert_configurations | ~20 | 104.0 KB | 16.0 KB | 48.0 KB | ~50 | ~54.3k | ~78.1k | 2026-11-25 |
| public.ui_navigation_events | ~110 | 104.0 KB | 24.0 KB | 48.0 KB | 0 | 9 | 2 |  |
| public.alerts_sent | 1 | 96.0 KB | 8.0 KB | 80.0 KB | 3 | ~230 | ~110 |  |
| public.driver_incidents | ~20 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~53.2k | ~180 |  |
| public.user_devices | 2 | 96.0 KB | 8.0 KB | 48.0 KB | ~10 | ~100 | ~100 | 2026-11-21 |
| public.auth_logs | 1 | 88.0 KB | 8.0 KB | 72.0 KB | 0 | ~190 | ~20 |  |
| public.lalamove_status_history | ~130 | 88.0 KB | 32.0 KB | 48.0 KB | 1 | ~90 | ~70 |  |
| public.login_attempts | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 4 | ~2.8k | ~20 |  |
| public.cron_job_logs | 0 | 80.0 KB | 8.0 KB | 48.0 KB | ~30 | ~190 | ~10 | 2026-12-01 |
| public.geo_usage | ~50 | 80.0 KB | 8.0 KB | 32.0 KB | 7 | ~8.6k | ~8k | 2026-11-24 |
| public.lalamove_quotations | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | ~30 | ~3.7k |  |
| public.notification_messages | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~13.1k | ~52k |  |
| public.order_geo_events | 1 | 80.0 KB | 8.0 KB | 64.0 KB | 2 | ~140 | 3 |  |
| public.tracking_events_default | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~130 | 2 |  |
| public.tracking_events_y2026m06 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~110 | 2 |  |
| public.tracking_events_y2026m07 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~110 | 2 |  |
| public.tracking_events_y2026m09 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~100 | 2 |  |
| public.tracking_events_y2026m10 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~110 | 2 |  |
| public.tracking_events_y2026m11 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~90 | 2 |  |
| public.tracking_events_y2026m12 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~80 | 2 |  |
| public.tracking_events_y2027m01 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~80 | 2 |  |
| public.user_roles | 2 | 80.0 KB | 8.0 KB | 64.0 KB | ~10 | ~17.5M | ~197.1k |  |
| public.webauthn_challenges | 0 | 80.0 KB | 8.0 KB | 64.0 KB | ~10 | ~100 | 1 |  |
| public.blocked_ips | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~870 | ~20 |  |
| public.contract_version_usage_monthly | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 5 |  |
| public.ext_cargos | ~20 | 64.0 KB | 8.0 KB | 16.0 KB | ~50 | ~30 | ~700 | 2026-12-28 |
| public.ext_colaboradores | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~50 | ~770 |  |
| public.ext_departamentos | ~10 | 64.0 KB | 8.0 KB | 16.0 KB | ~20 | ~30 | ~540 | 2026-12-29 |
| public.lalamove_uapi_sessions | 1 | 64.0 KB | 8.0 KB | 48.0 KB | ~40 | ~5.5k | 1 |  |
| public.lalamove_webhook_config | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~70 | 2 |  |
| public.new_device_alerts | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 0 |  |
| public.notification_routes | ~10 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~25.1k | ~1k |  |
| public.lalamove_stop_proofs | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~80 | 0 |  |
| public.role_permissions | ~60 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~53.3k | ~52.7k |  |
| public.feature_flags | 3 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~2.5k | 6 |  |
| public.geo_budget | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~2.6k | 8 |  |
| public.geo_defaults | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~60 | ~20 |  |
| public.geo_settings | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | ~30 | ~10.9k | ~310 |  |
| public.lalamove_cotacao_ref | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~10 | 4 |  |
| public.mcp_diagnostics_grants | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~80 | ~20 |  |
| public.messaging_settings | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~13k | 3 |  |
| public.mfa_sessions | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~60 | 2 |  |
| public.pedido_telefones_digitados | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | 3 | ~50 |  |
| public.permissions | ~30 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~53.3k | ~231.3k |  |
| public.geo_blocks | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~90 | 0 |  |
| public.lalamove_order_replacements | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~60 | 2 |  |
| public.lalamove_stops | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~2.5k | 1 |  |
| public.password_reset_tokens | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~320 | 1 |  |
| public.bitrix24_legado_arquivado | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~20 | 0 |  |
| public.edge_secrets | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~40 | ~42.1k |  |
| public.evento_inbox | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 5 |  |
| public.evento_publicacao_falha | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 3 |  |
| public.geo_price_list | 0 | 32.0 KB | 8.0 KB | 16.0 KB | ~10 | ~2.4k | ~3.8k |  |
| public.ip_whitelist | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 2 | ~80 | 3 |  |
| public.lalamove_priority_fee_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | 0 |  |
| public.notification_optouts | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 0 |  |
| public.outbox | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.outbox_entregas | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 3 |  |
| public.rate_limit_logs | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~190 | ~10 |  |
| public.report_presets | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~60 | 5 |  |
| public.user_passkeys | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~70 | 3 |  |
| public.user_preferences | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 2 | ~30 | ~26.3k |  |
| public.driver_locations | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~60 | 3 |  |
| public.email_verifications | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 3 |  |
| public.evento_inbox_erros | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~10 | 3 |  |
| public.lalamove_uapi_write_queue | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~580 |  |
| public.map_settings_overrides | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 0 |  |
| public.messaging_usage | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | ~12.9k |  |
| public.password_reset_requests | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~70 | 2 |  |
| public.risk_rules | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~60 | 2 |  |
| public.bitrix24_legado_tokens | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~430 | 5 |  |
| public.contratos_produzidos | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | 7 | 0 |  |
| public.evento_destinos | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~60 | ~10 |  |
| public.region_cache | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~180 | 3 |  |
| public.security_test_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~50 | 2 |  |
| public.tracking_events | ~200 | 0 B | 0 B | 0 B | 0 | 0 | 0 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_lalamove_rate_limits_endpoint_created | public.lalamove_rate_limits | 2.6 MB |
| idx_lalamove_rate_limits_errors | public.lalamove_rate_limits | 1.1 MB |
| idx_query_telemetry_errors | public.query_telemetry | 360.0 KB |
| idx_query_telemetry_operation_created | public.query_telemetry | 968.0 KB |
| idx_query_telemetry_rpc_created | public.query_telemetry | 1.0 MB |
| idx_web_vitals_metric_created | public.web_vitals | 312.0 KB |


## Storage

_nenhum_


## Auth (agregados)

| métrica | valor |
|---|---|
| usuários (~) | 8 |
| confirmados (~) | 8 |
| criados últimos 30d (~) | 4 |

| provider | usuários (~) |
|---|---|
| email | 8 |


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| postgres | ~290 | ~16.7M | 58292.52 | `SELECT table_schema AS schema, table_name AS "table", column_name AS "column", grantee, string_agg(privilege_type, $1 ORDER BY privilege_type) AS privileges FROM information_schema.column_privileges cp WHERE grantee NOT ` |
| service_role | ~19.5k | ~2M | 100.20 | `WITH pgrst_source AS (INSERT INTO "public"."ext_empresas"("atualizado_origem", "cnpj", "id", "is_carrier", "is_customer", "is_supplier", "nome", "nome_fantasia", "ramo_atividade", "razao_social", "sincronizado_em", "stat` |
| postgres | ~35.7k | ~1.6M | 44.70 | `select public.process_job_queue($1)` |
| postgres | ~28.4k | ~1M | 36.89 | `select public.invoke_edge($1) as req_id -- source: POST /v1/projects/:ref/database/query -- user: scoped_pat:b614050f-0b84-4367-92b4-f5aecf82a66b -- date: 2026-12-03T16:59:54.482Z` |
| service_role | ~113.6k | ~639.8k | 5.63 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_contract_name", "p_contract_version", "p_deprecated" FROM json_to_record(pgrst_payload.json_data) AS _(` |
| authenticated | ~26.5k | ~601.9k | 22.69 | `WITH pgrst_source AS ( SELECT "public"."alerts".* FROM "public"."alerts" WHERE "public"."alerts"."is_read" = $1 AND "public"."alerts"."is_dismissed" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_count AS (SELECT $7 FROM "publ` |
| service_role | ~37.3k | ~538.5k | 14.42 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM "public"."get_pending_escalations"() pgrst_call) SELECT $3::bigint AS total_result_set, pg_catalog.count(_postgrest_t) AS page_total, coalesce(json_agg(_postgrest_t), $4) ` |
| postgres | ~20.2k | ~535.1k | 26.50 | `select public.process_job_queue($1)` |
| postgres | ~280 | ~455.3k | 1597.67 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| service_role | ~7.4k | ~444.1k | 60.05 | `WITH pgrst_source AS (INSERT INTO "public"."ext_contatos"("atualizado_origem", "cargo", "departamento", "email", "empresa_id", "id", "nome", "sincronizado_em", "telefone", "whatsapp") SELECT "pgrst_body"."atualizado_orig` |
| postgres | ~13.9k | ~394.1k | 28.37 | `SELECT public.refresh_geo_jobs()` |
| postgres | ~32.5k | ~381.9k | 11.75 | `select net.http_post( url:=$1, headers:=$2::jsonb, body:=concat($3, now(), $4)::jsonb ) as request_id` |
| authenticated | ~26.9k | ~334.2k | 12.41 | `WITH pgrst_source AS ( SELECT "public"."role_permissions".*, row_to_json("role_permissions_permissions_1".*)::jsonb AS "permissions" FROM "public"."role_permissions" LEFT JOIN LATERAL ( SELECT "permissions_1".* FROM "pub` |
| authenticated | ~26.5k | ~269.7k | 10.17 | `WITH pgrst_source AS ( SELECT "public"."driver_incidents".* FROM "public"."driver_incidents" WHERE "public"."driver_incidents"."resolved" = $1 LIMIT $2 OFFSET $3 ) , pgrst_source_count AS (SELECT $5 FROM "public"."driver` |
| authenticator | ~340 | ~249.6k | 742.85 | `SELECT name FROM pg_timezone_names` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 11 |
| pgbouncer | idle | 1 |
| postgres | active | 1 |
| postgres | idle | 1 |
| supabase_admin | idle | 2 |
| supabase_admin |  | 1 |
