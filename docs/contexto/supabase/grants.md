# Grants


Roles da API: `anon` (sem login), `authenticated` (logado), `service_role` (bypass RLS). Grants de sistema (postgres, supabase_*) omitidos.

## Tabelas e views

| objeto | role | privilégios |
|---|---|---|
| public.active_tracking | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.active_tracking | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.alert_configurations | authenticated | INSERT, REFERENCES, TRIGGER, UPDATE |
| public.alert_configurations | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.alert_configurations_operator_view | authenticated | SELECT |
| public.alert_configurations_operator_view | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.alert_dedup | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.alert_dedup | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.alerts | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.alerts | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.alerts_sent | authenticated | INSERT, REFERENCES, TRIGGER, UPDATE |
| public.alerts_sent | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.alerts_sent_operator_view | authenticated | SELECT |
| public.alerts_sent_operator_view | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.audit_log | authenticated | INSERT, SELECT |
| public.audit_log | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.auth_logs | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.auth_logs | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.bitrix24_legado_arquivado | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.bitrix24_legado_tokens | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.blocked_ips | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.blocked_ips | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.cache_refresh_log | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.cache_refresh_log | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.cache_status | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.cache_status | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.contacts | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.contacts | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.contract_version_usage | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.contract_version_usage | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.contract_version_usage_monthly | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.contract_version_usage_monthly | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.contratos_produzidos | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.cron_job_logs | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.cron_job_logs | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.driver_approval_queue | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.driver_approval_queue | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.driver_evaluations | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.driver_evaluations | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.driver_incidents | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.driver_incidents | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.driver_locations | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.driver_locations | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.drivers | authenticated | INSERT, REFERENCES, TRIGGER, UPDATE |
| public.drivers | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.drivers_safe_view | authenticated | SELECT |
| public.drivers_safe_view | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.edge_secrets | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.email_verifications | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.email_verifications | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_destinos | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_fila_motivos | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_fila_saude | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_inbox | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_inbox_erros | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_inbox_sem_tratador | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_publicacao_falha | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_rota_entrada | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.evento_rota_saude | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ext_cargos | authenticated | SELECT |
| public.ext_cargos | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ext_colaboradores | authenticated | SELECT |
| public.ext_colaboradores | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ext_contatos | authenticated | SELECT |
| public.ext_contatos | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ext_departamentos | authenticated | SELECT |
| public.ext_departamentos | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ext_empresas | authenticated | SELECT |
| public.ext_empresas | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ext_fornecedores | authenticated | SELECT |
| public.ext_fornecedores | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ext_transportadoras | authenticated | SELECT |
| public.ext_transportadoras | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.feature_flags | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.feature_flags | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_blocks | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_blocks | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_budget | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_budget | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_cache | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_cache | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_defaults | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_defaults | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_price_list | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_price_list | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_settings | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_settings | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_usage | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_usage | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_usage_month | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.geo_usage_month | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ip_whitelist | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ip_whitelist | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.job_queue | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.job_queue | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.job_queue_processing_log | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.job_queue_processing_log | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_cotacao_ref | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_order_replacements | authenticated | INSERT, REFERENCES, TRIGGER, UPDATE |
| public.lalamove_order_replacements | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_orders | authenticated | INSERT, REFERENCES, TRIGGER, UPDATE |
| public.lalamove_orders | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_priority_fee_history | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_priority_fee_history | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_quotations | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_quotations | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_rate_limits | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_rate_limits | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_status_history | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.lalamove_status_history | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_stop_proofs | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.lalamove_stop_proofs | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_stops | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_stops_operator_view | authenticated | SELECT |
| public.lalamove_stops_operator_view | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_uapi_sessions | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_uapi_snapshot | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_uapi_snapshot | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_uapi_statement_item | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_uapi_write_queue | authenticated | SELECT |
| public.lalamove_uapi_write_queue | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_webhook_config | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.lalamove_webhook_config | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.login_attempts | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.login_attempts | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.map_settings_overrides | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.map_settings_overrides | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.mcp_diagnostics_grants | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.mcp_diagnostics_grants | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.message_templates | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.message_templates | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.messaging_settings | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.messaging_settings | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.messaging_usage | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.messaging_usage | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.mfa_sessions | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.mfa_sessions | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.new_device_alerts | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.new_device_alerts | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.notification_messages | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.notification_messages_operator_view | authenticated | SELECT |
| public.notification_messages_operator_view | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.notification_optouts | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.notification_optouts | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.notification_routes | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.notification_routes | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.order_geo_events | authenticated | DELETE, INSERT, REFERENCES, TRIGGER, TRUNCATE, UPDATE |
| public.order_geo_events | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.orders_operator_view | authenticated | SELECT |
| public.orders_operator_view | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.orders_safe_view | authenticated | SELECT |
| public.orders_safe_view | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.outbox | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.outbox_entregas | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.password_reset_requests | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.password_reset_requests | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.password_reset_tokens | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.password_reset_tokens | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.pedido_telefones_digitados | authenticated | SELECT |
| public.pedido_telefones_digitados | service_role | SELECT |
| public.permissions | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.permissions | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.promo_corrida_do_loggi | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.promo_corridas_a_vincular | authenticated | SELECT |
| public.promo_corridas_a_vincular | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.query_telemetry | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.query_telemetry | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.rate_limit_logs | authenticated | REFERENCES, SELECT, TRIGGER |
| public.rate_limit_logs | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.region_cache | authenticated | INSERT, SELECT |
| public.region_cache | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.registros_arquivados | service_role | SELECT |
| public.report_presets | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.report_presets | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.risk_rules | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.risk_rules | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.role_permissions | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.role_permissions | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.runtime_error_logs | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.runtime_error_logs | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.security_test_logs | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.security_test_logs | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_default | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_default | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m06 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m06 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m07 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m07 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m08 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m08 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m09 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m09 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m10 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m10 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m11 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m11 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m12 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2026m12 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2027m01 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2027m01 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2027m02 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2027m02 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2027m03 | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.tracking_events_y2027m03 | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ui_navigation_events | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.ui_navigation_events | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.user_devices | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.user_devices | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.user_passkeys | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.user_passkeys | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.user_preferences | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.user_preferences | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.user_roles | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.user_roles | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.vw_cadastros_externos | authenticated | SELECT |
| public.vw_cadastros_externos | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.vw_colaboradores | authenticated | SELECT |
| public.vw_colaboradores | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.web_vitals | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.web_vitals | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.webauthn_challenges | authenticated | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.webauthn_challenges | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| public.webhook_events | authenticated | INSERT, REFERENCES, SELECT, TRIGGER, UPDATE |
| public.webhook_events | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| storage.bucket_lifecycle_states | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| storage.buckets | anon | DELETE, INSERT, SELECT, UPDATE |
| storage.buckets | authenticated | DELETE, INSERT, SELECT, UPDATE |
| storage.buckets | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| storage.buckets_analytics | anon | DELETE, INSERT, SELECT, UPDATE |
| storage.buckets_analytics | authenticated | DELETE, INSERT, SELECT, UPDATE |
| storage.buckets_analytics | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| storage.buckets_vectors | anon | SELECT |
| storage.buckets_vectors | authenticated | SELECT |
| storage.buckets_vectors | service_role | SELECT |
| storage.lifecycle_abandoned_artifacts | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| storage.objects | anon | DELETE, INSERT, SELECT, UPDATE |
| storage.objects | authenticated | DELETE, INSERT, SELECT, UPDATE |
| storage.objects | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| storage.s3_multipart_uploads | anon | SELECT |
| storage.s3_multipart_uploads | authenticated | SELECT |
| storage.s3_multipart_uploads | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| storage.s3_multipart_uploads_parts | anon | SELECT |
| storage.s3_multipart_uploads_parts | authenticated | SELECT |
| storage.s3_multipart_uploads_parts | service_role | DELETE, INSERT, REFERENCES, SELECT, TRIGGER, TRUNCATE, UPDATE |
| storage.vector_indexes | anon | SELECT |
| storage.vector_indexes | authenticated | SELECT |
| storage.vector_indexes | service_role | SELECT |


## Colunas (grants parciais)

| coluna | role | privilégios |
|---|---|---|
| public.alert_configurations.alert_type | authenticated | SELECT |
| public.alert_configurations.channel | authenticated | SELECT |
| public.alert_configurations.conditions | authenticated | SELECT |
| public.alert_configurations.created_at | authenticated | SELECT |
| public.alert_configurations.created_by | authenticated | SELECT |
| public.alert_configurations.dedup_window_seconds | authenticated | SELECT |
| public.alert_configurations.email_addresses | authenticated | SELECT |
| public.alert_configurations.escalation_after_seconds | authenticated | SELECT |
| public.alert_configurations.escalation_email_addresses | authenticated | SELECT |
| public.alert_configurations.escalation_enabled | authenticated | SELECT |
| public.alert_configurations.escalation_slack_channels | authenticated | SELECT |
| public.alert_configurations.escalation_whatsapp_numbers | authenticated | SELECT |
| public.alert_configurations.fallback_channel | authenticated | SELECT |
| public.alert_configurations.fallback_recipients | authenticated | SELECT |
| public.alert_configurations.id | authenticated | SELECT |
| public.alert_configurations.is_enabled | authenticated | SELECT |
| public.alert_configurations.message_template | authenticated | SELECT |
| public.alert_configurations.min_interval_seconds | authenticated | SELECT |
| public.alert_configurations.n8n_webhook_url | authenticated | SELECT |
| public.alert_configurations.name | authenticated | SELECT |
| public.alert_configurations.notify_email | authenticated | SELECT |
| public.alert_configurations.notify_n8n_webhook | authenticated | SELECT |
| public.alert_configurations.notify_slack | authenticated | SELECT |
| public.alert_configurations.notify_sms | authenticated | SELECT |
| public.alert_configurations.notify_whatsapp | authenticated | SELECT |
| public.alert_configurations.notify_zapp_group | authenticated | SELECT |
| public.alert_configurations.notify_zapp_message | authenticated | SELECT |
| public.alert_configurations.recipients | authenticated | SELECT |
| public.alert_configurations.slack_channels | authenticated | SELECT |
| public.alert_configurations.sms_numbers | authenticated | SELECT |
| public.alert_configurations.updated_at | authenticated | SELECT |
| public.alert_configurations.whatsapp_numbers | authenticated | SELECT |
| public.alert_configurations.zapp_group_jids | authenticated | SELECT |
| public.alert_configurations.zapp_recipients | authenticated | SELECT |
| public.drivers.avg_delay_minutes | authenticated | SELECT |
| public.drivers.blacklist_reason | authenticated | SELECT |
| public.drivers.blacklisted | authenticated | SELECT |
| public.drivers.cancelled_deliveries | authenticated | SELECT |
| public.drivers.completed_deliveries | authenticated | SELECT |
| public.drivers.created_at | authenticated | SELECT |
| public.drivers.external_rating | authenticated | SELECT |
| public.drivers.external_success_rate | authenticated | SELECT |
| public.drivers.external_total_deliveries | authenticated | SELECT |
| public.drivers.failed_deliveries | authenticated | SELECT |
| public.drivers.failure_rate | authenticated | SELECT |
| public.drivers.first_seen_at | authenticated | SELECT |
| public.drivers.id | authenticated | SELECT |
| public.drivers.lalamove_id | authenticated | SELECT |
| public.drivers.last_active_at | authenticated | SELECT |
| public.drivers.last_delivery_at | authenticated | SELECT |
| public.drivers.last_evaluated_at | authenticated | SELECT |
| public.drivers.last_reply_at | authenticated | SELECT |
| public.drivers.name | authenticated | SELECT |
| public.drivers.notes | authenticated | SELECT |
| public.drivers.photo_url | authenticated | SELECT |
| public.drivers.preferred_channel | authenticated | SELECT |
| public.drivers.rating | authenticated | SELECT |
| public.drivers.risk_level | authenticated | SELECT |
| public.drivers.risk_reasons | authenticated | SELECT |
| public.drivers.risk_score | authenticated | SELECT |
| public.drivers.status | authenticated | SELECT |
| public.drivers.success_rate | authenticated | SELECT |
| public.drivers.total_deliveries | authenticated | SELECT |
| public.drivers.updated_at | authenticated | SELECT |
| public.drivers.vehicle_plate | authenticated | SELECT |
| public.drivers.vehicle_type | authenticated | SELECT |
| public.drivers.whatsapp_checked_at | authenticated | SELECT |
| public.drivers.whatsapp_status | authenticated | SELECT |
| public.drivers.whitelisted | authenticated | SELECT |
| public.lalamove_order_replacements.created_at | authenticated | SELECT |
| public.lalamove_order_replacements.id | authenticated | SELECT |
| public.lalamove_order_replacements.new_lalamove_id | authenticated | SELECT |
| public.lalamove_order_replacements.order_id | authenticated | SELECT |
| public.lalamove_order_replacements.previous_lalamove_id | authenticated | SELECT |
| public.lalamove_order_replacements.reason | authenticated | SELECT |
| public.lalamove_orders.actual_delivery | authenticated | SELECT |
| public.lalamove_orders.approach_eta_min | authenticated | SELECT |
| public.lalamove_orders.approach_radius_m | authenticated | SELECT |
| public.lalamove_orders.auto_notify_supplier | authenticated | SELECT |
| public.lalamove_orders.cancellation_notes | authenticated | SELECT |
| public.lalamove_orders.cancellation_reason | authenticated | SELECT |
| public.lalamove_orders.cancelled_at | authenticated | SELECT |
| public.lalamove_orders.cancelled_by | authenticated | SELECT |
| public.lalamove_orders.cost_center | authenticated | SELECT |
| public.lalamove_orders.created_at | authenticated | SELECT |
| public.lalamove_orders.currency | authenticated | SELECT |
| public.lalamove_orders.custom_rating | authenticated | SELECT |
| public.lalamove_orders.customer_name | authenticated | SELECT |
| public.lalamove_orders.delay_minutes | authenticated | SELECT |
| public.lalamove_orders.delivery_address | authenticated | SELECT |
| public.lalamove_orders.delivery_address_components | authenticated | SELECT |
| public.lalamove_orders.delivery_latitude | authenticated | SELECT |
| public.lalamove_orders.delivery_longitude | authenticated | SELECT |
| public.lalamove_orders.delivery_place_id | authenticated | SELECT |
| public.lalamove_orders.department | authenticated | SELECT |
| public.lalamove_orders.distance_meters | authenticated | SELECT |
| public.lalamove_orders.driver_id | authenticated | SELECT |
| public.lalamove_orders.driver_lalamove_id | authenticated | SELECT |
| public.lalamove_orders.driver_name | authenticated | SELECT |
| public.lalamove_orders.driver_plate | authenticated | SELECT |
| public.lalamove_orders.duration_minutes | authenticated | SELECT |
| public.lalamove_orders.estimated_delivery | authenticated | SELECT |
| public.lalamove_orders.geocode_match_confidence | authenticated | SELECT |
| public.lalamove_orders.geocode_precision | authenticated | SELECT |
| public.lalamove_orders.geocode_provider | authenticated | SELECT |
| public.lalamove_orders.id | authenticated | SELECT |
| public.lalamove_orders.internal_notes | authenticated | SELECT |
| public.lalamove_orders.internal_order_id | authenticated | SELECT |
| public.lalamove_orders.internal_status | authenticated | SELECT |
| public.lalamove_orders.is_urgent | authenticated | SELECT |
| public.lalamove_orders.lalamove_id | authenticated | SELECT |
| public.lalamove_orders.lalamove_status | authenticated | SELECT |
| public.lalamove_orders.metadata | authenticated | SELECT |
| public.lalamove_orders.notify_delivery_contact | authenticated | SELECT |
| public.lalamove_orders.outcome | authenticated | SELECT |
| public.lalamove_orders.pickup_address | authenticated | SELECT |
| public.lalamove_orders.pickup_address_components | authenticated | SELECT |
| public.lalamove_orders.pickup_contact_name | authenticated | SELECT |
| public.lalamove_orders.pickup_latitude | authenticated | SELECT |
| public.lalamove_orders.pickup_longitude | authenticated | SELECT |
| public.lalamove_orders.pickup_place_id | authenticated | SELECT |
| public.lalamove_orders.pod_received | authenticated | SELECT |
| public.lalamove_orders.priority_fee | authenticated | SELECT |
| public.lalamove_orders.priority_fee_currency | authenticated | SELECT |
| public.lalamove_orders.priority_fee_updated_at | authenticated | SELECT |
| public.lalamove_orders.quotation_expires_at | authenticated | SELECT |
| public.lalamove_orders.quotation_id | authenticated | SELECT |
| public.lalamove_orders.requires_address_review | authenticated | SELECT |
| public.lalamove_orders.requires_pod | authenticated | SELECT |
| public.lalamove_orders.route_deviation_threshold_minutes | authenticated | SELECT |
| public.lalamove_orders.scheduled_at | authenticated | SELECT |
| public.lalamove_orders.service_type | authenticated | SELECT |
| public.lalamove_orders.share_link | authenticated | SELECT |
| public.lalamove_orders.source | authenticated | SELECT |
| public.lalamove_orders.spa_category_id | authenticated | SELECT |
| public.lalamove_orders.spa_id | authenticated | SELECT |
| public.lalamove_orders.stalled_threshold_minutes | authenticated | SELECT |
| public.lalamove_orders.status | authenticated | SELECT |
| public.lalamove_orders.supplier_contact | authenticated | SELECT |
| public.lalamove_orders.tags | authenticated | SELECT |
| public.lalamove_orders.total_cost | authenticated | SELECT |
| public.lalamove_orders.updated_at | authenticated | SELECT |
| public.lalamove_orders.vehicle_type | authenticated | SELECT |
| public.lalamove_stops.address | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.address_components | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.arrived_at | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.completed_at | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.contact_name | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.contact_phone | authenticated | INSERT, UPDATE |
| public.lalamove_stops.created_at | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.geocode_match_confidence | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.geocode_precision | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.id | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.latitude | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.longitude | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.order_id | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.place_id | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.pod_delivered_at | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.pod_image_url | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.pod_status | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.remarks | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.stop_id | authenticated | INSERT, SELECT, UPDATE |
| public.lalamove_stops.stop_index | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.alert_id | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.attempt | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.body_preview | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.channel | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.client_message_id | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.cost_cents | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.created_at | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.delivered_at | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.direction | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.driver_id | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.error_code | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.event | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.expires_at | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.failed_at | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.fallback_of | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.id | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.metadata | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.occurred_at | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.order_id | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.provider | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.provider_message_id | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.provider_sequence | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.read_at | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.recipient_phone | authenticated | INSERT, UPDATE |
| public.notification_messages.role | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.segments | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.sent_at | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.status | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.stop_id | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.template_key | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.template_version | authenticated | INSERT, SELECT, UPDATE |
| public.notification_messages.updated_at | authenticated | INSERT, SELECT, UPDATE |
| public.order_geo_events.alert_id | authenticated | SELECT |
| public.order_geo_events.distance_m | authenticated | SELECT |
| public.order_geo_events.driver_lat | authenticated | SELECT |
| public.order_geo_events.driver_lng | authenticated | SELECT |
| public.order_geo_events.eta_min | authenticated | SELECT |
| public.order_geo_events.event_type | authenticated | SELECT |
| public.order_geo_events.id | authenticated | SELECT |
| public.order_geo_events.job_id | authenticated | SELECT |
| public.order_geo_events.notification_status | authenticated | SELECT |
| public.order_geo_events.notified_at | authenticated | SELECT |
| public.order_geo_events.order_id | authenticated | SELECT |
| public.order_geo_events.stop_index | authenticated | SELECT |
| public.order_geo_events.triggered_at | authenticated | SELECT |


## Sequences (roles da API)

| sequence | role | privilégios |
|---|---|---|
| public.bitrix24_legado_arquivado_id_seq | authenticated | USAGE, SELECT, UPDATE |
| public.bitrix24_legado_arquivado_id_seq | service_role | USAGE, SELECT, UPDATE |
| public.driver_locations_id_seq | authenticated | USAGE, SELECT, UPDATE |
| public.driver_locations_id_seq | service_role | USAGE, SELECT, UPDATE |
| public.evento_publicacao_falha_id_seq | service_role | USAGE, SELECT, UPDATE |
| public.lalamove_uapi_write_queue_id_seq | authenticated | USAGE, SELECT, UPDATE |
| public.lalamove_uapi_write_queue_id_seq | service_role | USAGE, SELECT, UPDATE |
| public.pedido_telefones_digitados_id_seq | authenticated | USAGE, SELECT, UPDATE |
| public.pedido_telefones_digitados_id_seq | service_role | USAGE, SELECT, UPDATE |
| public.ui_navigation_events_id_seq | authenticated | USAGE, SELECT, UPDATE |
| public.ui_navigation_events_id_seq | service_role | USAGE, SELECT, UPDATE |
| public.web_vitals_id_seq | authenticated | USAGE, SELECT, UPDATE |
| public.web_vitals_id_seq | service_role | USAGE, SELECT, UPDATE |


## Default privileges (aplicam-se a objetos NOVOS)

| schema | owner | tipo | ACL |
|---|---|---|---|
| auth | supabase_auth_admin | functions | postgres=X/supabase_auth_admin, dashboard_user=X/supabase_auth_admin |
| auth | supabase_auth_admin | sequences | postgres=rwU/supabase_auth_admin, dashboard_user=rwU/supabase_auth_admin |
| auth | supabase_auth_admin | tables | postgres=arwdDxtm/supabase_auth_admin, dashboard_user=arwdDxtm/supabase_auth_admin |
| cron | supabase_admin | functions | postgres=X*/supabase_admin |
| cron | supabase_admin | sequences | postgres=r*w*U*/supabase_admin |
| cron | supabase_admin | tables | postgres=a*r*w*d*D*x*t*m*/supabase_admin |
| extensions | supabase_admin | functions | postgres=X*/supabase_admin |
| extensions | supabase_admin | sequences | postgres=r*w*U*/supabase_admin |
| extensions | supabase_admin | tables | postgres=a*r*w*d*D*x*t*m*/supabase_admin |
| graphql | supabase_admin | functions | postgres=X/supabase_admin, anon=X/supabase_admin, authenticated=X/supabase_admin, service_role=X/supabase_admin |
| graphql | supabase_admin | sequences | postgres=rwU/supabase_admin, anon=rwU/supabase_admin, authenticated=rwU/supabase_admin, service_role=rwU/supabase_admin |
| graphql | supabase_admin | tables | postgres=arwdDxtm/supabase_admin, anon=arwdDxtm/supabase_admin, authenticated=arwdDxtm/supabase_admin, service_role=arwdDxtm/supabase_admin |
| graphql_public | supabase_admin | functions | postgres=X/supabase_admin, anon=X/supabase_admin, authenticated=X/supabase_admin, service_role=X/supabase_admin |
| graphql_public | supabase_admin | sequences | postgres=rwU/supabase_admin, anon=rwU/supabase_admin, authenticated=rwU/supabase_admin, service_role=rwU/supabase_admin |
| graphql_public | supabase_admin | tables | postgres=arwdDxtm/supabase_admin, anon=arwdDxtm/supabase_admin, authenticated=arwdDxtm/supabase_admin, service_role=arwdDxtm/supabase_admin |
| public | postgres | functions | postgres=X/postgres, anon=X/postgres, authenticated=X/postgres, service_role=X/postgres |
| public | postgres | sequences | postgres=rwU/postgres, authenticated=rwU/postgres, service_role=rwU/postgres |
| public | postgres | tables | postgres=arwdDxtm/postgres, authenticated=arwdDxtm/postgres, service_role=arwdDxtm/postgres |
| public | supabase_admin | functions | postgres=X/supabase_admin, anon=X/supabase_admin, authenticated=X/supabase_admin, service_role=X/supabase_admin |
| public | supabase_admin | sequences | postgres=rwU/supabase_admin, anon=rwU/supabase_admin, authenticated=rwU/supabase_admin, service_role=rwU/supabase_admin |
| public | supabase_admin | tables | postgres=arwdDxtm/supabase_admin, anon=arwdDxtm/supabase_admin, authenticated=arwdDxtm/supabase_admin, service_role=arwdDxtm/supabase_admin |
| realtime | supabase_admin | functions | postgres=X/supabase_admin, dashboard_user=X/supabase_admin |
| realtime | supabase_admin | sequences | postgres=rwU/supabase_admin, dashboard_user=rwU/supabase_admin |
| realtime | supabase_admin | tables | postgres=a*r*wdDxtm/supabase_admin, dashboard_user=arwdDxtm/supabase_admin |
| storage | postgres | functions | postgres=X/postgres, anon=X/postgres, authenticated=X/postgres, service_role=X/postgres |
| storage | postgres | sequences | postgres=rwU/postgres, anon=rwU/postgres, authenticated=rwU/postgres, service_role=rwU/postgres |
| storage | postgres | tables | postgres=arwdDxtm/postgres, anon=arwdDxtm/postgres, authenticated=arwdDxtm/postgres, service_role=arwdDxtm/postgres |
