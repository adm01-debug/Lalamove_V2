# Métricas (voláteis — mudam sem alteração de schema)

Valores aproximados de propósito, para não gerar commits a cada coleta. Fora de `snapshot.json`; o bruto está em `stats.json`.

## Banco

| métrica | valor |
|---|---|
| tamanho | 158.9 MB |
| schema public | 100.9 MB |


## Tabelas (ordenadas por tamanho)

| tabela | linhas (~) | total | heap | índices | linhas mortas (~) | seq scans (~) | idx scans (~) | último autovacuum |
|---|---|---|---|---|---|---|---|---|
| public.ext_empresas | ~59.3k | 40.8 MB | 25.2 MB | 15.5 MB | ~80 | ~40 | ~10.2M | 2026-12-20 |
| public.lalamove_rate_limits | ~27.3k | 16.3 MB | 10.3 MB | 6.0 MB | 0 | ~50 | ~10 | 2026-12-16 |
| public.lalamove_uapi_statement_item | ~11.6k | 8.8 MB | 5.5 MB | 3.2 MB | ~1.1k | ~20 | ~42.8k | 2026-11-28 |
| public.ext_contatos | ~25.1k | 8.4 MB | 5.9 MB | 2.4 MB | 0 | ~20 | ~3.4M | 2026-12-20 |
| public.query_telemetry | ~12.4k | 6.7 MB | 1.9 MB | 4.8 MB | 0 | ~130 | ~110 | 2026-12-16 |
| public.job_queue_processing_log | ~10.1k | 3.9 MB | 2.3 MB | 1.6 MB | ~1.4k | ~20 | ~30 | 2026-12-19 |
| public.job_queue | ~4.1k | 3.5 MB | 2.6 MB | 840.0 KB | ~210 | ~160 | ~119.7k | 2026-12-19 |
| public.alerts | ~1.6k | 1.7 MB | 1.0 MB | 608.0 KB | ~310 | ~3.1k | ~139.5k | 2026-11-24 |
| public.lalamove_uapi_snapshot | ~600 | 1.4 MB | 1000.0 KB | 160.0 KB | ~150 | ~810 | ~11.8k | 2026-11-29 |
| public.web_vitals | ~2.8k | 848.0 KB | 400.0 KB | 408.0 KB | 0 | ~20 | ~20 | 2026-12-19 |
| public.cache_refresh_log | ~2k | 744.0 KB | 264.0 KB | 440.0 KB | ~80 | ~70 | ~2k | 2026-12-19 |
| public.geo_cache | 9 | 712.0 KB | 136.0 KB | 256.0 KB | 0 | ~30 | ~5.5k | 2026-12-20 |
| public.webhook_events | ~650 | 528.0 KB | 280.0 KB | 216.0 KB | ~90 | ~220 | ~530 |  |
| public.ext_fornecedores | ~1.9k | 464.0 KB | 280.0 KB | 144.0 KB | 0 | ~10 | ~334.5k | 2026-12-20 |
| public.active_tracking | ~20 | 416.0 KB | 112.0 KB | 56.0 KB | ~40 | ~5.2k | ~26.2k | 2026-11-23 |
| public.lalamove_orders | ~50 | 344.0 KB | 72.0 KB | 232.0 KB | 2 | ~25.5k | ~64.5k | 2026-12-17 |
| public.contract_version_usage | ~380 | 312.0 KB | 104.0 KB | 168.0 KB | 1 | ~40 | ~77.9k | 2026-12-20 |
| public.tracking_events_y2026m08 | ~220 | 184.0 KB | 40.0 KB | 112.0 KB | 0 | ~80 | 2 |  |
| public.driver_approval_queue | 0 | 160.0 KB | 8.0 KB | 144.0 KB | ~20 | ~237.9k | ~3.7k |  |
| public.runtime_error_logs | 7 | 160.0 KB | 16.0 KB | 112.0 KB | 7 | ~200 | ~60 |  |
| public.contacts | ~30 | 144.0 KB | 8.0 KB | 128.0 KB | 2 | ~440 | ~70 |  |
| public.audit_log | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | 6 | ~40 | ~20 |  |
| public.ext_transportadoras | ~390 | 128.0 KB | 48.0 KB | 40.0 KB | 0 | ~20 | ~116.3k | 2026-12-20 |
| public.message_templates | ~20 | 128.0 KB | 16.0 KB | 80.0 KB | 0 | ~60 | ~40 |  |
| public.tracking_events_y2027m02 | 0 | 128.0 KB | 0 B | 120.0 KB | 0 | ~30 | 0 |  |
| public.alert_dedup | ~10 | 112.0 KB | 8.0 KB | 64.0 KB | 5 | ~9k | ~110 | 2026-12-20 |
| public.driver_evaluations | 0 | 112.0 KB | 8.0 KB | 96.0 KB | 2 | ~60 | 1 |  |
| public.drivers | ~20 | 112.0 KB | 8.0 KB | 96.0 KB | 5 | ~22.1k | ~28.9k |  |
| public.alert_configurations | ~20 | 104.0 KB | 16.0 KB | 48.0 KB | ~50 | ~46k | ~51.5k | 2026-11-25 |
| public.driver_incidents | ~20 | 96.0 KB | 8.0 KB | 80.0 KB | 0 | ~42.6k | ~180 |  |
| public.user_devices | 2 | 96.0 KB | 8.0 KB | 48.0 KB | ~10 | ~80 | ~100 | 2026-11-21 |
| public.alerts_sent | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 3 | ~180 | ~110 |  |
| public.auth_logs | 1 | 88.0 KB | 8.0 KB | 72.0 KB | 0 | ~160 | ~20 |  |
| public.lalamove_status_history | ~130 | 88.0 KB | 32.0 KB | 48.0 KB | 1 | ~50 | ~60 |  |
| public.login_attempts | 0 | 88.0 KB | 8.0 KB | 72.0 KB | 2 | ~1.1k | ~20 |  |
| public.cron_job_logs | 0 | 80.0 KB | 8.0 KB | 48.0 KB | ~20 | ~160 | ~10 | 2026-12-01 |
| public.geo_usage | ~40 | 80.0 KB | 8.0 KB | 32.0 KB | ~20 | ~7.7k | ~6.7k | 2026-11-24 |
| public.lalamove_quotations | 0 | 80.0 KB | 8.0 KB | 64.0 KB | 3 | 8 | ~700 |  |
| public.notification_messages | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~5.6k | ~37.1k |  |
| public.order_geo_events | 1 | 80.0 KB | 8.0 KB | 64.0 KB | 2 | ~130 | 3 |  |
| public.tracking_events_default | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~100 | 2 |  |
| public.tracking_events_y2026m06 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~80 | 2 |  |
| public.tracking_events_y2026m07 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~80 | 2 |  |
| public.tracking_events_y2026m09 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~80 | 2 |  |
| public.tracking_events_y2026m10 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~80 | 2 |  |
| public.tracking_events_y2026m11 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~60 | 2 |  |
| public.tracking_events_y2026m12 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~50 | 2 |  |
| public.tracking_events_y2027m01 | 0 | 80.0 KB | 0 B | 72.0 KB | 0 | ~50 | 2 |  |
| public.user_roles | 2 | 80.0 KB | 8.0 KB | 64.0 KB | ~10 | ~13.9M | ~197.1k |  |
| public.webauthn_challenges | 0 | 80.0 KB | 8.0 KB | 64.0 KB | ~10 | ~70 | 1 |  |
| public.blocked_ips | 0 | 64.0 KB | 8.0 KB | 48.0 KB | ~10 | ~410 | ~20 |  |
| public.contract_version_usage_monthly | 0 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 5 |  |
| public.ext_cargos | ~10 | 64.0 KB | 8.0 KB | 16.0 KB | ~40 | ~20 | ~390 | 2026-12-18 |
| public.ext_colaboradores | ~20 | 64.0 KB | 8.0 KB | 48.0 KB | ~20 | ~30 | ~450 |  |
| public.ext_departamentos | ~10 | 64.0 KB | 8.0 KB | 16.0 KB | ~20 | ~20 | ~310 | 2026-12-19 |
| public.lalamove_uapi_sessions | 1 | 64.0 KB | 8.0 KB | 48.0 KB | ~50 | ~4.5k | 1 |  |
| public.lalamove_webhook_config | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~50 | 2 |  |
| public.new_device_alerts | 1 | 64.0 KB | 8.0 KB | 48.0 KB | 0 | ~40 | 0 |  |
| public.notification_routes | ~10 | 64.0 KB | 8.0 KB | 48.0 KB | 1 | ~17.6k | ~1k |  |
| public.lalamove_stop_proofs | 0 | 56.0 KB | 0 B | 48.0 KB | 0 | ~50 | 0 |  |
| public.role_permissions | ~60 | 56.0 KB | 8.0 KB | 48.0 KB | 0 | ~42.7k | ~42.1k |  |
| public.bitrix24_stage_mappings | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~40 | 7 |  |
| public.feature_flags | 3 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~250 | 3 |  |
| public.geo_budget | 2 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~2.3k | 8 |  |
| public.geo_defaults | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~40 | ~20 |  |
| public.geo_settings | ~10 | 48.0 KB | 8.0 KB | 32.0 KB | ~30 | ~2.2k | ~250 |  |
| public.mcp_diagnostics_grants | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 2 | ~60 | ~20 |  |
| public.messaging_settings | 1 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~5.6k | 3 |  |
| public.mfa_sessions | 0 | 48.0 KB | 8.0 KB | 32.0 KB | 1 | ~40 | 2 |  |
| public.permissions | ~30 | 48.0 KB | 8.0 KB | 32.0 KB | 0 | ~42.6k | ~185.8k |  |
| public.bitrix24_activities | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 4 |  |
| public.geo_blocks | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~80 | 0 |  |
| public.lalamove_order_replacements | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~40 | 2 |  |
| public.lalamove_stops | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~2.5k | 1 |  |
| public.password_reset_tokens | 0 | 40.0 KB | 0 B | 32.0 KB | 0 | ~280 | 1 |  |
| public.bitrix24_spa_sync | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~20 | 1 |  |
| public.edge_secrets | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 0 | ~10 | ~21.2k |  |
| public.geo_price_list | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 4 | ~2.2k | ~3.4k |  |
| public.ip_whitelist | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 2 | ~70 | 3 |  |
| public.lalamove_priority_fee_history | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 0 |  |
| public.notification_optouts | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~40 | 0 |  |
| public.rate_limit_logs | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~160 | ~10 |  |
| public.report_presets | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 5 |  |
| public.user_passkeys | 0 | 32.0 KB | 0 B | 24.0 KB | 0 | ~50 | 3 |  |
| public.user_preferences | 0 | 32.0 KB | 8.0 KB | 16.0 KB | 2 | ~20 | ~21k |  |
| public.bitrix24_sync | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~2.5k | 2 |  |
| public.driver_locations | 0 | 24.0 KB | 0 B | 24.0 KB | 0 | ~50 | 3 |  |
| public.email_verifications | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~30 | 3 |  |
| public.lalamove_uapi_write_queue | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | 5 | 0 |  |
| public.map_settings_overrides | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 0 |  |
| public.messaging_usage | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~20 | ~5.5k |  |
| public.password_reset_requests | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~50 | 2 |  |
| public.risk_rules | 0 | 24.0 KB | 0 B | 16.0 KB | 0 | ~40 | 2 |  |
| public.bitrix24_tokens | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~370 | 5 |  |
| public.region_cache | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~150 | 3 |  |
| public.security_test_logs | 0 | 16.0 KB | 0 B | 8.0 KB | 0 | ~30 | 2 |  |
| public.tracking_events | ~200 | 0 B | 0 B | 0 B | 0 | 0 | 0 |  |


## Índices nunca usados (candidatos a remoção; ignore PK/UNIQUE)

| índice | tabela | tamanho |
|---|---|---|
| idx_lalamove_rate_limits_endpoint_created | public.lalamove_rate_limits | 2.6 MB |
| idx_lalamove_rate_limits_errors | public.lalamove_rate_limits | 1.1 MB |
| idx_query_telemetry_errors | public.query_telemetry | 360.0 KB |
| idx_query_telemetry_operation_created | public.query_telemetry | 912.0 KB |
| idx_query_telemetry_rpc_created | public.query_telemetry | 976.0 KB |
| idx_web_vitals_metric_created | public.web_vitals | 184.0 KB |


## Storage

_nenhum_


## Auth (agregados)

| métrica | valor |
|---|---|
| usuários (~) | 8 |
| confirmados (~) | 8 |
| criados últimos 30d (~) | 5 |

| provider | usuários (~) |
|---|---|
| email | 8 |


## Consultas mais custosas (pg_stat_statements, desde o último reset)
| role | chamadas (~) | total ms (~) | média ms | query |
|---|---|---|---|---|
| postgres | ~280 | ~15.9M | 57532.17 | `SELECT table_schema AS schema, table_name AS "table", column_name AS "column", grantee, string_agg(privilege_type, $1 ORDER BY privilege_type) AS privileges FROM information_schema.column_privileges cp WHERE grantee NOT ` |
| service_role | ~10.2k | ~1M | 99.09 | `WITH pgrst_source AS (INSERT INTO "public"."ext_empresas"("atualizado_origem", "cnpj", "id", "is_carrier", "is_customer", "is_supplier", "nome", "nome_fantasia", "ramo_atividade", "razao_social", "sincronizado_em", "stat` |
| postgres | ~20.8k | ~920k | 44.18 | `select public.process_job_queue($1)` |
| postgres | ~17.4k | ~631.6k | 36.22 | `select public.invoke_edge($1) as req_id -- source: POST /v1/projects/:ref/database/query -- user: scoped_pat:b614050f-0b84-4367-92b4-f5aecf82a66b -- date: 2026-12-03T16:59:54.482Z` |
| postgres | ~20.2k | ~535.1k | 26.50 | `select public.process_job_queue($1)` |
| authenticated | ~21.2k | ~480.7k | 22.62 | `WITH pgrst_source AS ( SELECT "public"."alerts".* FROM "public"."alerts" WHERE "public"."alerts"."is_read" = $1 AND "public"."alerts"."is_dismissed" = $2 LIMIT $3 OFFSET $4 ) , pgrst_source_count AS (SELECT $7 FROM "publ` |
| service_role | ~77.2k | ~462k | 5.99 | `WITH pgrst_source AS (SELECT pgrst_call.pgrst_scalar FROM (SELECT $1 AS json_data) pgrst_payload, LATERAL (SELECT "p_contract_name", "p_contract_version", "p_deprecated" FROM json_to_record(pgrst_payload.json_data) AS _(` |
| service_role | ~34.4k | ~427.9k | 12.44 | `WITH pgrst_source AS (SELECT "pgrst_call".* FROM "public"."get_pending_escalations"() pgrst_call) SELECT $3::bigint AS total_result_set, pg_catalog.count(_postgrest_t) AS page_total, coalesce(json_agg(_postgrest_t), $4) ` |
| postgres | ~280 | ~427.6k | 1549.38 | `SELECT jobid, runid, status, start_time, end_time, EXTRACT($2 FROM (end_time - start_time))::numeric(10,2) AS seconds, left(return_message, $3) AS return_message FROM (SELECT *, row_number() OVER (PARTITION BY jobid ORDE` |
| postgres | ~32.5k | ~381.9k | 11.75 | `select net.http_post( url:=$1, headers:=$2::jsonb, body:=concat($3, now(), $4)::jsonb ) as request_id` |
| authenticated | ~21.6k | ~272.6k | 12.63 | `WITH pgrst_source AS ( SELECT "public"."role_permissions".*, row_to_json("role_permissions_permissions_1".*)::jsonb AS "permissions" FROM "public"."role_permissions" LEFT JOIN LATERAL ( SELECT "permissions_1".* FROM "pub` |
| authenticated | ~21.2k | ~220.1k | 10.36 | `WITH pgrst_source AS ( SELECT "public"."driver_incidents".* FROM "public"."driver_incidents" WHERE "public"."driver_incidents"."resolved" = $1 LIMIT $2 OFFSET $3 ) , pgrst_source_count AS (SELECT $5 FROM "public"."driver` |
| authenticator | ~300 | ~213.7k | 717.24 | `SELECT name FROM pg_timezone_names` |
| service_role | ~3.4k | ~205.6k | 61.09 | `WITH pgrst_source AS (INSERT INTO "public"."ext_contatos"("atualizado_origem", "cargo", "departamento", "email", "empresa_id", "id", "nome", "sincronizado_em", "telefone", "whatsapp") SELECT "pgrst_body"."atualizado_orig` |
| postgres | ~680 | ~181.8k | 268.48 | `SELECT public.refresh_cache_view()` |


## Conexões
| usuário | estado | n |
|---|---|---|
| authenticator | idle | 11 |
| pgbouncer | idle | 1 |
| postgres | active | 1 |
| postgres | idle | 2 |
| supabase_admin | idle | 2 |
| supabase_admin |  | 1 |
