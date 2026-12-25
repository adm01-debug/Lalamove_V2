# Matriz edge function x tabela

> Gerado por `node scripts/ci/gerar-matriz-edge-tabela.mjs` — não editar à mão.
> Fonte: chamadas `.from('tabela')`, `.rpc('funcao')` e `.from(expressao)` em `supabase/functions/<funcao>/**/*.ts` (sem testes e sem `_shared`).
>
> Chamadas `storage.from('bucket')` são bucket de storage, não tabela, e ficam de fora.
> `.rpc(nome, args)` com o nome em variável (passkey-login/register) não é resolvido estaticamente.
> `.from(expressao)` não é resolvido estaticamente e aparece listado em "From em variável".
> SQL cru é acusado em "SQL cru" (`sql` + template ou `.sql()/.unsafe()`); hoje nenhuma edge usa.

## Por função

<<<<<<< HEAD
| Função | Tabelas | RPCs | From em variável | SQL cru |
|---|---|---|---|---|
| `check-driver-alerts` | `active_tracking`, `alert_configurations`, `alerts` | — | — | — |
| `check-external-api` | `ext_contatos`, `ext_empresas`, `vw_colaboradores` | `geo_usage_increment` | — | — |
| `dp-sync` | `ext_cargos`, `ext_colaboradores`, `ext_departamentos` | — | — | — |
| `escalate-alerts` | — | `get_pending_escalations` | — | — |
| `evaluate-driver` | `alerts`, `driver_approval_queue`, `driver_evaluations`, `drivers`, `lalamove_orders`, `rate_limit_logs`, `risk_rules` | `driver_incident_stats` | — | — |
| `eventos-inbox` | — | — | — | — |
| `external-companies` | `vw_cadastros_externos` | — | `config.table`, `getConfig.table`, `listConfig.table` | — |
| `external-db-bridge` | `query_telemetry` | — | `payload.table` | — |
| `geo-admin` | `audit_log`, `user_roles` | — | — | — |
| `geo-gateway` | `alerts`, `geo_budget`, `geo_cache`, `geo_price_list`, `geo_settings`, `geo_usage_month`, `query_telemetry` | `geo_budget_status`, `geo_usage_increment` | — | — |
| `get-mapbox-token` | — | — | — | — |
| `job-worker` | `active_tracking`, `alert_configurations`, `driver_locations`, `geo_defaults`, `lalamove_orders`, `lalamove_stops`, `notification_messages`, `tracking_events` | `geo_emit_event`, `mark_job_completed`, `mark_job_failed`, `record_messaging_usage` | — | — |
| `lalamove-api` | `active_tracking`, `alerts`, `drivers`, `lalamove_orders`, `lalamove_priority_fee_history`, `lalamove_quotations`, `lalamove_rate_limits`, `lalamove_status_history`, `lalamove_stop_proofs`, `lalamove_stops`, `lalamove_webhook_config`, `rate_limit_logs` | `claim_alert_notification` | — | — |
| `lalamove-gateway` | `alerts`, `lalamove_rate_limits` | `claim_alert_notification` | — | — |
| `lalamove-token-refresh` | `alerts`, `lalamove_uapi_sessions`, `lalamove_uapi_snapshot`, `webhook_events` | `claim_alert_notification`, `resolve_alerts_por_titulo` | — | — |
| `lalamove-uapi` | `lalamove_orders`, `lalamove_uapi_sessions`, `lalamove_uapi_snapshot`, `lalamove_uapi_statement_item`, `lalamove_uapi_write_queue` | `get_active_uapi_token` | — | — |
| `lalamove-webhook` | `active_tracking`, `alerts`, `driver_locations`, `drivers`, `feature_flags`, `lalamove_order_replacements`, `lalamove_orders`, `lalamove_status_history`, `lalamove_stop_proofs`, `lalamove_stops`, `tracking_events`, `webhook_events` | `add_job`, `end_order_tracking` | — | — |
| `llm-wh` | — | — | — | — |
| `login-guard` | — | `check_login_lockout_v2`, `clear_login_attempts`, `record_failed_login_v2` | — | — |
| `mcp-query` | `query_telemetry` | `can_run_db_diagnostics`, `mcp_introspect` | — | — |
| `mfa-session-log` | `mfa_sessions` | — | — | — |
| `new-device-alert` | `auth_logs`, `new_device_alerts`, `user_devices` | `edge_secret`, `is_known_device` | — | — |
| `passkey-login` | `user_passkeys`, `webauthn_challenges` | — | — | — |
| `passkey-register` | `user_passkeys`, `webauthn_challenges` | — | — | — |
| `password-reset-request` | `password_reset_requests` | `email_has_account` | — | — |
| `route-analyzer` | `alerts`, `drivers`, `lalamove_orders`, `user_roles` | — | — | — |
| `send-manual-message` | `lalamove_orders` | — | — | — |
| `send-notification` | `active_tracking`, `alert_configurations`, `alerts`, `alerts_sent`, `drivers`, `geo_defaults`, `job_queue`, `lalamove_orders`, `order_geo_events` | `claim_alert_notification`, `is_phone_opted_out`, `record_messaging_usage` | — | — |
| `simulate-driver-movement` | `active_tracking`, `tracking_events`, `user_roles` | — | — | — |
| `singu-sync` | `ext_contatos`, `ext_empresas`, `ext_fornecedores`, `ext_transportadoras` | — | — | — |
| `sms-callback` | — | — | — | — |
| `telemetry-csp-report` | — | — | — | — |
| `test-notification` | `alert_configurations` | — | — | — |
| `web-vitals` | `web_vitals` | — | — | — |
| `zapp-callback` | `active_tracking`, `alerts`, `driver_incidents`, `drivers`, `lalamove_orders`, `lalamove_stop_proofs`, `lalamove_stops`, `notification_messages`, `notification_optouts`, `tracking_events` | — | — | — |
=======
| Função | Tabelas |
|---|---|
| `bitrix24-oauth-callback` | `bitrix24_tokens` |
| `bitrix24-process-queue` | `bitrix24_activities`, `bitrix24_stage_mappings`, `bitrix24_sync`, `bitrix24_tokens` |
| `bitrix24-spa-sync` | `bitrix24_activities`, `bitrix24_spa_sync`, `bitrix24_stage_mappings`, `bitrix24_tokens`, `lalamove_orders`, `lalamove_stops`, `notification_messages` |
| `bitrix24-sync` | `bitrix24_activities`, `bitrix24_stage_mappings`, `bitrix24_sync`, `bitrix24_tokens`, `lalamove_orders` |
| `check-driver-alerts` | `active_tracking`, `alert_configurations`, `alerts` |
| `check-external-api` | — |
| `dp-sync` | `ext_cargos`, `ext_colaboradores`, `ext_departamentos` |
| `escalate-alerts` | — |
| `evaluate-driver` | `alerts`, `driver_approval_queue`, `driver_evaluations`, `driver_incidents`, `drivers`, `lalamove_orders`, `rate_limit_logs`, `risk_rules` |
| `external-companies` | `vw_cadastros_externos` |
| `external-db-bridge` | `query_telemetry` |
| `geo-admin` | `audit_log`, `user_roles` |
| `geo-gateway` | `alerts`, `geo_budget`, `geo_cache`, `geo_price_list`, `geo_settings`, `geo_usage_month`, `query_telemetry` |
| `get-mapbox-token` | — |
| `job-worker` | `active_tracking`, `alert_configurations`, `driver_locations`, `geo_defaults`, `lalamove_orders`, `lalamove_stops`, `notification_messages`, `tracking_events` |
| `lalamove-api` | `active_tracking`, `alerts`, `drivers`, `lalamove_orders`, `lalamove_priority_fee_history`, `lalamove_quotations`, `lalamove_rate_limits`, `lalamove_status_history`, `lalamove_stops`, `rate_limit_logs` |
| `lalamove-gateway` | `alerts`, `lalamove_rate_limits` |
| `lalamove-token-refresh` | `alerts`, `lalamove_uapi_sessions`, `lalamove_uapi_snapshot`, `webhook_events` |
| `lalamove-uapi` | `lalamove_orders`, `lalamove_uapi_sessions`, `lalamove_uapi_snapshot`, `lalamove_uapi_statement_item`, `lalamove_uapi_write_queue` |
| `lalamove-webhook` | `active_tracking`, `alerts`, `driver_locations`, `drivers`, `feature_flags`, `lalamove_order_replacements`, `lalamove_orders`, `lalamove_status_history`, `lalamove_stop_proofs`, `lalamove_stops`, `tracking_events`, `webhook_events` |
| `llm-wh` | — |
| `login-guard` | — |
| `mcp-query` | `query_telemetry` |
| `mfa-session-log` | `mfa_sessions` |
| `new-device-alert` | `auth_logs`, `new_device_alerts`, `user_devices` |
| `passkey-login` | `user_passkeys`, `webauthn_challenges` |
| `passkey-register` | `user_passkeys`, `webauthn_challenges` |
| `password-reset-request` | `password_reset_requests` |
| `rotate-tokens` | `alerts`, `bitrix24_tokens` |
| `route-analyzer` | `alerts`, `drivers`, `lalamove_orders`, `user_roles` |
| `send-manual-message` | `lalamove_orders` |
| `send-notification` | `active_tracking`, `alert_configurations`, `alerts`, `alerts_sent`, `bitrix24_tokens`, `drivers`, `geo_defaults`, `job_queue`, `lalamove_orders`, `order_geo_events` |
| `simulate-driver-movement` | `active_tracking`, `tracking_events`, `user_roles` |
| `singu-sync` | `ext_contatos`, `ext_empresas`, `ext_fornecedores`, `ext_transportadoras` |
| `sms-callback` | — |
| `telemetry-csp-report` | — |
| `test-notification` | `alert_configurations` |
| `web-vitals` | `web_vitals` |
| `zapp-callback` | `active_tracking`, `alerts`, `driver_incidents`, `drivers`, `lalamove_orders`, `lalamove_stop_proofs`, `lalamove_stops`, `notification_messages`, `notification_optouts`, `tracking_events` |
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145

## Por tabela

| Tabela | Funções |
|---|---|
| `active_tracking` | `check-driver-alerts`, `job-worker`, `lalamove-api`, `lalamove-webhook`, `send-notification`, `simulate-driver-movement`, `zapp-callback` |
| `alert_configurations` | `check-driver-alerts`, `job-worker`, `send-notification`, `test-notification` |
| `alerts` | `check-driver-alerts`, `evaluate-driver`, `geo-gateway`, `lalamove-api`, `lalamove-gateway`, `lalamove-token-refresh`, `lalamove-webhook`, `route-analyzer`, `send-notification`, `zapp-callback` |
| `alerts_sent` | `send-notification` |
| `audit_log` | `geo-admin` |
| `auth_logs` | `new-device-alert` |
| `driver_approval_queue` | `evaluate-driver` |
| `driver_evaluations` | `evaluate-driver` |
| `driver_incidents` | `zapp-callback` |
| `driver_locations` | `job-worker`, `lalamove-webhook` |
| `drivers` | `evaluate-driver`, `lalamove-api`, `lalamove-webhook`, `route-analyzer`, `send-notification`, `zapp-callback` |
| `ext_cargos` | `dp-sync` |
| `ext_colaboradores` | `dp-sync` |
| `ext_contatos` | `check-external-api`, `singu-sync` |
| `ext_departamentos` | `dp-sync` |
| `ext_empresas` | `check-external-api`, `singu-sync` |
| `ext_fornecedores` | `singu-sync` |
| `ext_transportadoras` | `singu-sync` |
| `feature_flags` | `lalamove-webhook` |
| `geo_budget` | `geo-gateway` |
| `geo_cache` | `geo-gateway` |
| `geo_defaults` | `job-worker`, `send-notification` |
| `geo_price_list` | `geo-gateway` |
| `geo_settings` | `geo-gateway` |
| `geo_usage_month` | `geo-gateway` |
| `job_queue` | `send-notification` |
| `lalamove_order_replacements` | `lalamove-webhook` |
| `lalamove_orders` | `evaluate-driver`, `job-worker`, `lalamove-api`, `lalamove-uapi`, `lalamove-webhook`, `route-analyzer`, `send-manual-message`, `send-notification`, `zapp-callback` |
| `lalamove_priority_fee_history` | `lalamove-api` |
| `lalamove_quotations` | `lalamove-api` |
| `lalamove_rate_limits` | `lalamove-api`, `lalamove-gateway` |
| `lalamove_status_history` | `lalamove-api`, `lalamove-webhook` |
<<<<<<< HEAD
| `lalamove_stop_proofs` | `lalamove-api`, `lalamove-webhook`, `zapp-callback` |
| `lalamove_stops` | `job-worker`, `lalamove-api`, `lalamove-webhook`, `zapp-callback` |
=======
| `lalamove_stop_proofs` | `lalamove-webhook`, `zapp-callback` |
| `lalamove_stops` | `bitrix24-spa-sync`, `job-worker`, `lalamove-api`, `lalamove-webhook`, `zapp-callback` |
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
| `lalamove_uapi_sessions` | `lalamove-token-refresh`, `lalamove-uapi` |
| `lalamove_uapi_snapshot` | `lalamove-token-refresh`, `lalamove-uapi` |
| `lalamove_uapi_statement_item` | `lalamove-uapi` |
| `lalamove_uapi_write_queue` | `lalamove-uapi` |
<<<<<<< HEAD
| `lalamove_webhook_config` | `lalamove-api` |
=======
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
| `mfa_sessions` | `mfa-session-log` |
| `new_device_alerts` | `new-device-alert` |
| `notification_messages` | `job-worker`, `zapp-callback` |
| `notification_optouts` | `zapp-callback` |
| `order_geo_events` | `send-notification` |
| `password_reset_requests` | `password-reset-request` |
| `query_telemetry` | `external-db-bridge`, `geo-gateway`, `mcp-query` |
| `rate_limit_logs` | `evaluate-driver`, `lalamove-api` |
| `risk_rules` | `evaluate-driver` |
| `tracking_events` | `job-worker`, `lalamove-webhook`, `simulate-driver-movement`, `zapp-callback` |
| `user_devices` | `new-device-alert` |
| `user_passkeys` | `passkey-login`, `passkey-register` |
| `user_roles` | `geo-admin`, `route-analyzer`, `simulate-driver-movement` |
| `vw_cadastros_externos` | `external-companies` |
| `vw_colaboradores` | `check-external-api` |
| `web_vitals` | `web-vitals` |
| `webauthn_challenges` | `passkey-login`, `passkey-register` |
| `webhook_events` | `lalamove-token-refresh`, `lalamove-webhook` |

## Por RPC

| RPC | Funções |
|---|---|
| `add_job` | `lalamove-webhook` |
| `can_run_db_diagnostics` | `mcp-query` |
| `check_login_lockout_v2` | `login-guard` |
| `claim_alert_notification` | `lalamove-api`, `lalamove-gateway`, `lalamove-token-refresh`, `send-notification` |
| `clear_login_attempts` | `login-guard` |
| `driver_incident_stats` | `evaluate-driver` |
| `edge_secret` | `new-device-alert` |
| `email_has_account` | `password-reset-request` |
| `end_order_tracking` | `lalamove-webhook` |
| `geo_budget_status` | `geo-gateway` |
| `geo_emit_event` | `job-worker` |
| `geo_usage_increment` | `check-external-api`, `geo-gateway` |
| `get_active_uapi_token` | `lalamove-uapi` |
| `get_pending_escalations` | `escalate-alerts` |
| `is_known_device` | `new-device-alert` |
| `is_phone_opted_out` | `send-notification` |
| `mark_job_completed` | `job-worker` |
| `mark_job_failed` | `job-worker` |
| `mcp_introspect` | `mcp-query` |
| `record_failed_login_v2` | `login-guard` |
| `record_messaging_usage` | `job-worker`, `send-notification` |
| `resolve_alerts_por_titulo` | `lalamove-token-refresh` |

## From em variável (não resolvido)

| Função | Expressão |
|---|---|
| `external-companies` | `config.table` |
| `external-companies` | `getConfig.table` |
| `external-companies` | `listConfig.table` |
| `external-db-bridge` | `payload.table` |

## SQL cru

Nenhuma edge usa SQL cru.
