# CHANGELOG do snapshot Supabase

Diff semântico gerado a cada coleta em que algo mudou.

## 2026-12-05 11:45 UTC

- **cron jobs** adicionado (1): `51:bitrix24_rotate_tokens_hourly`
- **functions** alterado (3): `public.invoke_edge(p_fn text, p_body jsonb)`, `public.is_country_blocked(_country_code text)`, `public.process_job_queue(p_limit integer)`
- **migrations** adicionado (1): `20261206180000_cron_rotate_tokens`

## 2026-12-05 02:23 UTC

- **colunas** alterado (2): `public.lalamove_orders.service_type`, `public.lalamove_orders.vehicle_type`
- **constraints** alterado (5): `public.geo_budget.geo_budget_updated_by_fkey`, `public.geo_defaults.geo_defaults_updated_by_fkey`, `public.geo_settings.geo_settings_updated_by_fkey`, `public.job_queue.job_queue_created_by_fkey`, `public.lalamove_webhook_config.lalamove_webhook_config_registered_by_fkey`
- **functions** adicionado (4): `public.admin_assign_user_role(p_user_id uuid, p_role app_role, p_notes text, p_expires_at timestamp with time zone, p_email text)`, `public.admin_list_user_roles()`, `public.admin_revoke_user_role(p_user_id uuid, p_role app_role)`, `public.current_aal2()`
- **functions** alterado (5): `public.cleanup_old_cron_logs()`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_aal2()`, `public.refresh_cache_view(p_view_name text, p_triggered_by text)`, `public.run_daily_cleanup_with_logging()`
- **indexes** removido (3): `public.idx_contract_version_usage_monthly_month`, `public.idx_order_replacements_prev_id`, `public.idx_webhooks_type`
- **migrations** adicionado (5): `20261203190000_user_roles_gestao_com_mfa`, `20261204200000_deduplica_crons_limpeza`, `20261204210000_fk_autoria_on_delete_set_null`, `20261205090000_documenta_service_type_vehicle_type`, `20261206090000_remover_indices_redundantes`

## 2026-12-04 19:42 UTC

- **constraints** alterado (1): `public.driver_evaluations.driver_evaluations_failure_rate_range`
- **cron jobs** adicionado (1): `50:cleanup_processing_logs_daily`
- **functions** adicionado (1): `public.get_http_cron_health(p_window interval)`
- **functions** alterado (10): `public.add_job(p_type text, p_payload jsonb, p_priority integer, p_max_attempts integer, p_dedup_key text, p_metadata jsonb)`, `public.claim_alert_notification(p_dedup_key text, p_alert_type alert_type, p_window_seconds integer)`, `public.cleanup_processing_logs()`, `public.geo_emit_event(p_order_id uuid, p_driver_id uuid, p_event alert_type, p_stop_index integer, p_lat numeric, p_lng numeric, p_distance_m numeric, p_eta_min integer, p_title text, p_message text, p_enqueue boolean, p_metadata jsonb)`, `public.geo_haversine_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)`, `public.geo_point_to_polyline_m(plat double precision, plng double precision, polyline jsonb)`, `public.has_role(_user_id uuid, _role app_role)`, `public.mark_job_failed(p_job_id uuid, p_error_message text, p_error_stack text)`, `public.notify_lalamove_quota_low()`, `public.notify_webhook_security_event()`
- **indexes** adicionado (1): `public.uq_notification_optouts_norm`
- **migrations** adicionado (7): `20261129090000_optouts_indice_unico_normalizado`, `20261203230000_alertas_seguranca_enfileiram_entrega`, `20261203235000_job_queue_remove_policies_permissivas`, `20261204130000_http_cron_health`, `20261204140000_schedule_processing_log_cleanup`, `20261204180000_risk_rules_campos_avaliador`, `20261204190000_driver_evaluations_failure_rate_percentual`
- **tabelas** alterado (1): `public.risk_rules`

## 2026-12-04 11:07 UTC

- **functions** alterado (1): `public.normalize_br_phone(p_phone text)`

## 2026-12-03 22:04 UTC

- **colunas** removido (10): `public.tracking_events_y2026m05.created_at`, `public.tracking_events_y2026m05.driver_id`, `public.tracking_events_y2026m05.event_type`, `public.tracking_events_y2026m05.heading`, `public.tracking_events_y2026m05.id`, `public.tracking_events_y2026m05.latitude`, `public.tracking_events_y2026m05.longitude`, `public.tracking_events_y2026m05.metadata`, `public.tracking_events_y2026m05.order_id`, `public.tracking_events_y2026m05.speed`
- **constraints** removido (5): `public.tracking_events_y2026m05.tracking_events_heading_check`, `public.tracking_events_y2026m05.tracking_events_latitude_check`, `public.tracking_events_y2026m05.tracking_events_longitude_check`, `public.tracking_events_y2026m05.tracking_events_speed_check`, `public.tracking_events_y2026m05.tracking_events_y2026m05_pkey`
- **cron jobs** adicionado (3): `42:check-driver-alerts`, `43:escalate-unacknowledged-alerts`, `44:lalamove_uapi_token_refresh_hourly`
- **cron jobs** removido (3): `18:escalate-unacknowledged-alerts`, `19:lalamove_uapi_token_refresh_hourly`, `29:check-driver-alerts`
- **functions** adicionado (2): `public.get_cron_jobs_status()`, `public.invoke_edge(p_fn text, p_body jsonb)`
- **functions** alterado (1): `public.geo_evaluate_tracking()`
- **grants** removido (3): `public.lalamove_uapi_sessions:authenticated`, `public.tracking_events_y2026m05:authenticated`, `public.tracking_events_y2026m05:service_role`
- **indexes** removido (4): `public.tracking_events_y2026m05_created_at_idx`, `public.tracking_events_y2026m05_driver_id_created_at_idx`, `public.tracking_events_y2026m05_order_id_created_at_idx`, `public.tracking_events_y2026m05_pkey`
- **lints** adicionado (2): `policy_auth_fn_not_wrapped:public.user_roles.Users can view own roles`, `rls_no_policies:public.lalamove_uapi_sessions`
- **migrations** adicionado (4): `20261128140000_harden_user_roles_rls`, `20261128150000_cron_invoke_edge_vault`, `20261128170000_uapi_sessions_sem_leitura_cliente`, `20261128230000_geo_evaluate_tracking_notify_delivery`
- **policies (RLS)** removido (2): `public.lalamove_uapi_sessions.Admins can manage UAPI sessions`, `public.tracking_events_y2026m05.Operational roles can view tracking`
- **policies (RLS)** alterado (1): `public.user_roles.Users can view own roles`
- **tabelas** removido (1): `public.tracking_events_y2026m05`
- **tabelas** alterado (1): `public.lalamove_uapi_sessions`

## 2026-12-01 00:49 UTC

- **colunas** adicionado (10): `public.tracking_events_y2027m02.created_at`, `public.tracking_events_y2027m02.driver_id`, `public.tracking_events_y2027m02.event_type`, `public.tracking_events_y2027m02.heading`, `public.tracking_events_y2027m02.id`, `public.tracking_events_y2027m02.latitude`, `public.tracking_events_y2027m02.longitude`, `public.tracking_events_y2027m02.metadata`, `public.tracking_events_y2027m02.order_id`, `public.tracking_events_y2027m02.speed`
- **constraints** adicionado (5): `public.tracking_events_y2027m02.tracking_events_heading_check`, `public.tracking_events_y2027m02.tracking_events_latitude_check`, `public.tracking_events_y2027m02.tracking_events_longitude_check`, `public.tracking_events_y2027m02.tracking_events_speed_check`, `public.tracking_events_y2027m02.tracking_events_y2027m02_pkey`
- **grants** adicionado (2): `public.tracking_events_y2027m02:authenticated`, `public.tracking_events_y2027m02:service_role`
- **indexes** adicionado (5): `public.tracking_events_y2027m02_created_at_idx`, `public.tracking_events_y2027m02_created_brin`, `public.tracking_events_y2027m02_driver_id_created_at_idx`, `public.tracking_events_y2027m02_order_id_created_at_idx`, `public.tracking_events_y2027m02_pkey`
- **lints** adicionado (1): `policy_auth_fn_not_wrapped:public.tracking_events_y2027m02.Operational roles can view tracking`
- **policies (RLS)** adicionado (1): `public.tracking_events_y2027m02.Operational roles can view tracking`
- **tabelas** adicionado (1): `public.tracking_events_y2027m02`

## 2026-11-29 03:17 UTC

- **functions** alterado (1): `public.end_order_tracking(p_order_id uuid, p_reason text)`

## 2026-11-29 01:56 UTC

- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.is_aal2()`

## 2026-11-28 22:14 UTC

- **functions** alterado (3): `public.geo_usage_increment(p_provider text, p_function text, p_sku text, p_count integer)`, `public.has_role(_user_id uuid, _role app_role)`, `public.refresh_cache_view(p_view_name text, p_triggered_by text)`
- **migrations** adicionado (1): `20261128210000_refresh_cache_view_guarda_papel`

## 2026-11-28 21:13 UTC

- **colunas** alterado (1): `public.lalamove_stops.pod_status`
- **constraints** alterado (1): `public.lalamove_stops.lalamove_stops_pod_status_valid`
- **migrations** adicionado (1): `20261128120000_lalamove_stops_pod_status_default`

## 2026-11-28 11:12 UTC

- **colunas** adicionado (6): `public.lalamove_uapi_statement_item.city_id`, `public.lalamove_uapi_statement_item.first_seen_at`, `public.lalamove_uapi_statement_item.item_key`, `public.lalamove_uapi_statement_item.last_seen_at`, `public.lalamove_uapi_statement_item.occurred_at_local`, `public.lalamove_uapi_statement_item.payload`
- **constraints** adicionado (1): `public.lalamove_uapi_statement_item.lalamove_uapi_statement_item_pkey`
- **grants** adicionado (1): `public.lalamove_uapi_statement_item:service_role`
- **indexes** adicionado (2): `public.lalamove_uapi_statement_item_paginate_idx`, `public.lalamove_uapi_statement_item_pkey`
- **lints** adicionado (1): `rls_no_policies:public.lalamove_uapi_statement_item`
- **migrations** adicionado (1): `20261127010000_lalamove_uapi_statement_item`
- **tabelas** adicionado (1): `public.lalamove_uapi_statement_item`

## 2026-11-26 00:35 UTC

- **functions** alterado (6): `public.check_login_lockout_v2(p_email text, p_ip_address inet)`, `public.has_role(_user_id uuid, _role app_role)`, `public.is_phone_opted_out(p_phone text)`, `public.messaging_month_cost_cents(p_month date)`, `public.record_failed_login_v2(p_email text, p_ip_address inet, p_user_agent text)`, `public.refresh_cache_view(p_view_name text, p_triggered_by text)`

## 2026-11-25 22:16 UTC

- **constraints** adicionado (11): `public.tracking_events.tracking_events_pkey`, `public.tracking_events_default.tracking_events_default_pkey`, `public.tracking_events_y2026m05.tracking_events_y2026m05_pkey`, `public.tracking_events_y2026m06.tracking_events_y2026m06_pkey`, `public.tracking_events_y2026m07.tracking_events_y2026m07_pkey`, `public.tracking_events_y2026m08.tracking_events_y2026m08_pkey`, `public.tracking_events_y2026m09.tracking_events_y2026m09_pkey`, `public.tracking_events_y2026m10.tracking_events_y2026m10_pkey`, `public.tracking_events_y2026m11.tracking_events_y2026m11_pkey`, `public.tracking_events_y2026m12.tracking_events_y2026m12_pkey`, `public.tracking_events_y2027m01.tracking_events_y2027m01_pkey`
- **functions** alterado (25): `public.cleanup_expired_tokens()`, `public.cleanup_old_audit_logs(p_auth_retention_days integer, p_telemetry_retention_days integer)`, `public.cleanup_old_cron_logs()`, `public.cleanup_old_login_attempts()`, `public.cleanup_old_observability_logs(p_error_retention_days integer, p_rate_limit_retention_days integer)`, `public.cleanup_old_region_cache(p_retention_days integer)`, `public.ensure_tracking_events_partition(p_month date)`, `public.geo_haversine_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)`, `public.geo_point_to_polyline_m(plat double precision, plng double precision, polyline jsonb)`, `public.geo_point_to_segment_m(plat double precision, plng double precision, alat double precision, alng double precision, blat double precision, blng double precision)`, `public.invalidate_old_tokens()`, `public.is_phone_opted_out(p_phone text)`, `public.messaging_month_cost_cents(p_month date)`, `public.normalize_br_phone(p_phone text)`, `public.notification_messages_touch()`, `public.notification_status_transition_allowed(p_from text, p_to text)`, `public.provision_tracking_partitions()`, `public.prune_tracking_events_partitions(p_retention_months integer)`, `public.refresh_cache_view(p_view_name text, p_triggered_by text)`, `public.rollup_contract_version_usage(p_retention_days integer)`, `public.run_daily_cleanup()`, `public.run_daily_cleanup_with_logging()`, `public.run_rls_security_audit()`, `public.sanitize_auth_log_metadata()`, `public.set_token_expiration()`
- **grants** alterado (1): `public.audit_log:authenticated`
- **indexes** adicionado (21): `public.geo_budget_updated_by_idx`, `public.geo_defaults_updated_by_idx`, `public.geo_settings_updated_by_idx`, `public.lalamove_webhook_config_registered_by_idx`, `public.message_templates_updated_by_idx`, `public.messaging_settings_updated_by_idx`, `public.notification_messages_alert_id_idx`, `public.notification_messages_fallback_of_idx`, `public.notification_optouts_created_by_idx`, `public.notification_routes_updated_by_idx`, `public.tracking_events_default_pkey`, `public.tracking_events_pkey`, `public.tracking_events_y2026m05_pkey`, `public.tracking_events_y2026m06_pkey`, `public.tracking_events_y2026m07_pkey`, `public.tracking_events_y2026m08_pkey`, `public.tracking_events_y2026m09_pkey`, `public.tracking_events_y2026m10_pkey`, `public.tracking_events_y2026m11_pkey`, `public.tracking_events_y2026m12_pkey`, `public.tracking_events_y2027m01_pkey`
- **indexes** removido (3): `public.tracking_events_y2026m11_created_brin`, `public.tracking_events_y2026m12_created_brin`, `public.tracking_events_y2027m01_created_brin`
- **lints** removido (234): `fk_without_index:public.geo_budget.geo_budget_updated_by_fkey`, `fk_without_index:public.geo_defaults.geo_defaults_updated_by_fkey`, `fk_without_index:public.geo_settings.geo_settings_updated_by_fkey`, `fk_without_index:public.lalamove_webhook_config.lalamove_webhook_config_registered_by_fkey`, `fk_without_index:public.message_templates.message_templates_updated_by_fkey`, `fk_without_index:public.messaging_settings.messaging_settings_updated_by_fkey`, `fk_without_index:public.notification_messages.notification_messages_alert_id_fkey`, `fk_without_index:public.notification_messages.notification_messages_fallback_of_fkey`, `fk_without_index:public.notification_optouts.notification_optouts_created_by_fkey`, `fk_without_index:public.notification_routes.notification_routes_updated_by_fkey`, `no_primary_key:public.tracking_events`, `policy_auth_fn_not_wrapped:public.active_tracking.Admins can delete tracking`, `policy_auth_fn_not_wrapped:public.active_tracking.Authorized roles can view tracking`, `policy_auth_fn_not_wrapped:public.active_tracking.Managers can insert tracking`, `policy_auth_fn_not_wrapped:public.active_tracking.Managers can update tracking`, `policy_auth_fn_not_wrapped:public.active_tracking.Viewers can view tracking`, `policy_auth_fn_not_wrapped:public.alert_configurations.Admins can delete alert configs`, `policy_auth_fn_not_wrapped:public.alert_configurations.Admins managers can view alert configs`, `policy_auth_fn_not_wrapped:public.alert_configurations.Managers can insert alert configs`, `policy_auth_fn_not_wrapped:public.alert_configurations.Managers can update alert configs`, `policy_auth_fn_not_wrapped:public.alert_configurations.Viewers can view alert configs`, `policy_auth_fn_not_wrapped:public.alert_dedup.Authorized roles can view alert dedup`, `policy_auth_fn_not_wrapped:public.alerts.Authorized roles can view alerts`, `policy_auth_fn_not_wrapped:public.alerts.Managers can delete alerts`, `policy_auth_fn_not_wrapped:public.alerts.Operators can insert alerts`, `policy_auth_fn_not_wrapped:public.alerts.Operators can update alerts`, `policy_auth_fn_not_wrapped:public.alerts.Viewers can view alerts`, `policy_auth_fn_not_wrapped:public.alerts_sent.Admins can delete alerts sent`, `policy_auth_fn_not_wrapped:public.alerts_sent.Authorized roles can view alerts sent`, `policy_auth_fn_not_wrapped:public.alerts_sent.Managers can update alerts sent`, `policy_auth_fn_not_wrapped:public.alerts_sent.System can insert alerts sent`, `policy_auth_fn_not_wrapped:public.audit_log.audit_log_select`, `policy_auth_fn_not_wrapped:public.auth_logs.Admins can view all auth logs`, `policy_auth_fn_not_wrapped:public.auth_logs.Authenticated can insert auth logs`, `policy_auth_fn_not_wrapped:public.auth_logs.Users can view own auth logs`, `policy_auth_fn_not_wrapped:public.bitrix24_activities.Admins can delete activities`, `policy_auth_fn_not_wrapped:public.bitrix24_activities.Authorized roles can view activities`, `policy_auth_fn_not_wrapped:public.bitrix24_activities.Managers can insert activities`, `policy_auth_fn_not_wrapped:public.bitrix24_activities.Managers can update activities`, `policy_auth_fn_not_wrapped:public.bitrix24_spa_sync.Admin manager view spa sync` … (+194)
- **migrations** adicionado (6): `20261126180000_hardening_searchpath_indices_fk`, `20261126190000_audit_log_policies_restritas`, `20261126200000_rls_auth_initplan`, `20261126210000_tracking_events_pk`, `20261126220000_revoke_anon_funcoes_definer`, `20261126230000_revoke_authenticated_manutencao`
- **policies (RLS)** alterado (221): `public.active_tracking.Admins can delete tracking`, `public.active_tracking.Authorized roles can view tracking`, `public.active_tracking.Managers can insert tracking`, `public.active_tracking.Managers can update tracking`, `public.active_tracking.Viewers can view tracking`, `public.alert_configurations.Admins can delete alert configs`, `public.alert_configurations.Admins managers can view alert configs`, `public.alert_configurations.Managers can insert alert configs`, `public.alert_configurations.Managers can update alert configs`, `public.alert_configurations.Viewers can view alert configs`, `public.alert_dedup.Authorized roles can view alert dedup`, `public.alerts.Authorized roles can view alerts`, `public.alerts.Managers can delete alerts`, `public.alerts.Operators can insert alerts`, `public.alerts.Operators can update alerts`, `public.alerts.Viewers can view alerts`, `public.alerts_sent.Admins can delete alerts sent`, `public.alerts_sent.Authorized roles can view alerts sent`, `public.alerts_sent.Managers can update alerts sent`, `public.alerts_sent.System can insert alerts sent`, `public.audit_log.audit_log_insert`, `public.audit_log.audit_log_select`, `public.auth_logs.Admins can view all auth logs`, `public.auth_logs.Authenticated can insert auth logs`, `public.auth_logs.Users can view own auth logs`, `public.bitrix24_activities.Admins can delete activities`, `public.bitrix24_activities.Authorized roles can view activities`, `public.bitrix24_activities.Managers can insert activities`, `public.bitrix24_activities.Managers can update activities`, `public.bitrix24_spa_sync.Admin manager view spa sync`, `public.bitrix24_stage_mappings.Admins can delete stage mappings`, `public.bitrix24_stage_mappings.Authorized roles can view stage mappings`, `public.bitrix24_stage_mappings.Managers can insert stage mappings`, `public.bitrix24_stage_mappings.Managers can update stage mappings`, `public.bitrix24_sync.Authorized roles can view sync data`, `public.bitrix24_sync.Managers can delete sync data`, `public.bitrix24_sync.Operators can insert sync data`, `public.bitrix24_sync.Operators can update sync data`, `public.bitrix24_tokens.Admins can delete tokens`, `public.bitrix24_tokens.Admins can insert tokens` … (+181)

## 2026-11-25 18:16 UTC

- **migrations** adicionado (1): `20261126170000_enable_delivery_alert_notifications`

## 2026-11-25 13:16 UTC

- **grants** removido (1): `public.cache_status:anon`
- **migrations** adicionado (1): `20261126160000_revoke_anon_metric_views`

## 2026-11-25 12:21 UTC

- **functions** alterado (11): `public.cache_view_count(p_view text)`, `public.cleanup_processing_logs()`, `public.create_audit_log(p_action text, p_resource_type text, p_resource_id uuid, p_changes jsonb)`, `public.end_order_tracking(p_order_id uuid, p_reason text)`, `public.geo_budget_notify_if_needed()`, `public.notification_messages_scrub_bodies(p_keep_days integer)`, `public.process_job_queue(p_limit integer)`, `public.record_failed_login_v2(p_email text, p_ip_address inet, p_user_agent text)`, `public.record_messaging_usage(p_channel text, p_provider text, p_messages integer, p_segments integer, p_cost_cents integer, p_day date)`, `public.refresh_geo_jobs()`, `public.trg_close_tracking_on_order_end()`
- **lints** removido (9): `rpc_anon_executable:public.cache_view_count(p_view text)`, `rpc_anon_executable:public.cleanup_processing_logs()`, `rpc_anon_executable:public.create_audit_log(p_action text, p_resource_type text, p_resource_id uuid, p_changes jsonb)`, `rpc_anon_executable:public.end_order_tracking(p_order_id uuid, p_reason text)`, `rpc_anon_executable:public.geo_budget_notify_if_needed()`, `rpc_anon_executable:public.notification_messages_scrub_bodies(p_keep_days integer)`, `rpc_anon_executable:public.process_job_queue(p_limit integer)`, `rpc_anon_executable:public.record_messaging_usage(p_channel text, p_provider text, p_messages integer, p_segments integer, p_cost_cents integer, p_day date)`, `rpc_anon_executable:public.refresh_geo_jobs()`
- **migrations** adicionado (1): `20261126150000_least_privilege_funcoes_manutencao`

## 2026-11-24 21:13 UTC

- **functions** alterado (2): `public.can_run_db_diagnostics(_user_id uuid)`, `public.mcp_introspect(p_operation text, p_params jsonb)`
- **migrations** adicionado (9): `20261121201800_indices_alert_id_created_by`, `20261122013022_geo_place_id_provider_prefix`, `20261122150000_fix_alert_configs_anon_insert`, `20261122150100_fix_public_rls_bypass`, `20261122160000_fix_supplier_notify_disabled`, `20261123100000_geo_settings_auto_and_mapbox_only`, `20261123110000_cron_refresh_cache_views`, `20261126130000_geo_jobs_freshness`, `20261126140000_uapi_snapshot`

## 2026-11-24 18:17 UTC

- **colunas** adicionado (8): `public.geo_budget.blocked_warned_month`, `public.lalamove_uapi_snapshot.city_id`, `public.lalamove_uapi_snapshot.collected_at`, `public.lalamove_uapi_snapshot.collected_by`, `public.lalamove_uapi_snapshot.expires_at`, `public.lalamove_uapi_snapshot.payload`, `public.lalamove_uapi_snapshot.resource`, `public.lalamove_uapi_snapshot.updated_at`
- **constraints** adicionado (1): `public.lalamove_uapi_snapshot.lalamove_uapi_snapshot_pkey`
- **cron jobs** adicionado (1): `31:geo-budget-notify`
- **functions** adicionado (1): `public.geo_budget_notify_if_needed()`
- **functions** alterado (3): `public.add_job(p_type text, p_payload jsonb, p_priority integer, p_max_attempts integer, p_dedup_key text, p_metadata jsonb)`, `public.geo_budget_status()`, `public.has_role(_user_id uuid, _role app_role)`
- **grants** adicionado (2): `public.lalamove_uapi_snapshot:authenticated`, `public.lalamove_uapi_snapshot:service_role`
- **indexes** adicionado (2): `public.lalamove_uapi_snapshot_expires_at_idx`, `public.lalamove_uapi_snapshot_pkey`
- **lints** adicionado (2): `policy_auth_fn_not_wrapped:public.lalamove_uapi_snapshot.equipe le snapshot uapi`, `rpc_anon_executable:public.geo_budget_notify_if_needed()`
- **migrations** adicionado (1): `20261123120000_geo_budget_cron`
- **policies (RLS)** adicionado (2): `public.lalamove_uapi_snapshot.equipe le snapshot uapi`, `public.lalamove_uapi_snapshot.service role escreve snapshot uapi`
- **tabelas** adicionado (1): `public.lalamove_uapi_snapshot`

## 2026-11-24 15:15 UTC

- **functions** alterado (2): `public.add_job(p_type text, p_payload jsonb, p_priority integer, p_max_attempts integer, p_dedup_key text, p_metadata jsonb)`, `public.refresh_geo_jobs()`

## 2026-11-24 02:20 UTC

- **functions** alterado (1): `public.messaging_month_cost_cents(p_month date)`
- **realtime** removido (1): `supabase_realtime_messages_publication:realtime.messages_2026_11_20`

## 2026-11-24 00:32 UTC

- **realtime** adicionado (3): `supabase_realtime_messages_publication:realtime.messages_2026_11_25`, `supabase_realtime_messages_publication:realtime.messages_2026_11_26`, `supabase_realtime_messages_publication:realtime.messages_2026_11_27`

## 2026-11-23 23:14 UTC

- **colunas** adicionado (43): `public.drivers.last_reply_at`, `public.drivers.preferred_channel`, `public.drivers.whatsapp_checked_at`, `public.drivers.whatsapp_status`, `public.message_templates.body`, `public.message_templates.channel`, `public.message_templates.created_at`, `public.message_templates.event`, `public.message_templates.id`, `public.message_templates.is_active`, `public.message_templates.key`, `public.message_templates.max_length`, `public.message_templates.role`, `public.message_templates.updated_at`, `public.message_templates.updated_by`, `public.message_templates.variables`, `public.message_templates.version`, `public.messaging_settings.id`, `public.messaging_settings.monthly_budget_cents`, `public.messaging_settings.pilot_mode`, `public.messaging_settings.quiet_hours_by_role`, `public.messaging_settings.shadow_mode`, `public.messaging_settings.sms_fallback_after_min`, `public.messaging_settings.sms_provider`, `public.messaging_settings.updated_at`, `public.messaging_settings.updated_by`, `public.messaging_settings.whatsapp_provider`, `public.messaging_usage.channel`, `public.messaging_usage.cost_cents`, `public.messaging_usage.day`, `public.messaging_usage.messages`, `public.messaging_usage.provider`, `public.messaging_usage.segments`, `public.messaging_usage.updated_at`, `public.notification_routes.channels`, `public.notification_routes.event`, `public.notification_routes.fallback_after_min`, `public.notification_routes.is_enabled`, `public.notification_routes.reply_timeout_min`, `public.notification_routes.requires_reply` … (+3)
- **constraints** adicionado (26): `public.drivers.drivers_preferred_channel_check`, `public.drivers.drivers_whatsapp_status_check`, `public.message_templates.message_templates_body_check`, `public.message_templates.message_templates_channel_check`, `public.message_templates.message_templates_key_channel_version_key`, `public.message_templates.message_templates_max_length_check`, `public.message_templates.message_templates_pkey`, `public.message_templates.message_templates_role_check`, `public.message_templates.message_templates_updated_by_fkey`, `public.message_templates.message_templates_version_check`, `public.messaging_settings.messaging_settings_id_check`, `public.messaging_settings.messaging_settings_monthly_budget_cents_check`, `public.messaging_settings.messaging_settings_pkey`, `public.messaging_settings.messaging_settings_sms_fallback_after_min_check`, `public.messaging_settings.messaging_settings_sms_provider_check`, `public.messaging_settings.messaging_settings_updated_by_fkey`, `public.messaging_settings.messaging_settings_whatsapp_provider_check`, `public.messaging_usage.messaging_usage_cost_cents_check`, `public.messaging_usage.messaging_usage_messages_check`, `public.messaging_usage.messaging_usage_pkey`, `public.messaging_usage.messaging_usage_segments_check`, `public.notification_routes.notification_routes_fallback_after_min_check`, `public.notification_routes.notification_routes_pkey`, `public.notification_routes.notification_routes_reply_timeout_min_check`, `public.notification_routes.notification_routes_role_check`, `public.notification_routes.notification_routes_updated_by_fkey`
- **functions** adicionado (2): `public.messaging_month_cost_cents(p_month date)`, `public.record_messaging_usage(p_channel text, p_provider text, p_messages integer, p_segments integer, p_cost_cents integer, p_day date)`
- **functions** alterado (2): `public.has_role(_user_id uuid, _role app_role)`, `public.is_phone_opted_out(p_phone text)`
- **grants** adicionado (8): `public.message_templates:authenticated`, `public.message_templates:service_role`, `public.messaging_settings:authenticated`, `public.messaging_settings:service_role`, `public.messaging_usage:authenticated`, `public.messaging_usage:service_role`, `public.notification_routes:authenticated`, `public.notification_routes:service_role`
- **indexes** adicionado (9): `public.message_templates_active_key_idx`, `public.message_templates_event_idx`, `public.message_templates_key_channel_version_key`, `public.message_templates_pkey`, `public.messaging_settings_pkey`, `public.messaging_usage_day_idx`, `public.messaging_usage_pkey`, `public.notification_routes_event_idx`, `public.notification_routes_pkey`
- **lints** adicionado (12): `fk_without_index:public.message_templates.message_templates_updated_by_fkey`, `fk_without_index:public.messaging_settings.messaging_settings_updated_by_fkey`, `fk_without_index:public.notification_routes.notification_routes_updated_by_fkey`, `policy_auth_fn_not_wrapped:public.message_templates.admin edita templates`, `policy_auth_fn_not_wrapped:public.message_templates.equipe le templates`, `policy_auth_fn_not_wrapped:public.messaging_settings.admin edita configuracao de mensageria`, `policy_auth_fn_not_wrapped:public.messaging_settings.equipe le configuracao de mensageria`, `policy_auth_fn_not_wrapped:public.messaging_usage.equipe le uso de mensageria`, `policy_auth_fn_not_wrapped:public.notification_routes.admin edita rotas de notificacao`, `policy_auth_fn_not_wrapped:public.notification_routes.equipe le rotas de notificacao`, `rpc_anon_executable:public.messaging_month_cost_cents(p_month date)`, `rpc_anon_executable:public.record_messaging_usage(p_channel text, p_provider text, p_messages integer, p_segments integer, p_cost_cents integer, p_day date)`
- **migrations** adicionado (1): `20261126120000_messaging_foundation`
- **policies (RLS)** adicionado (11): `public.message_templates.admin edita templates`, `public.message_templates.equipe le templates`, `public.message_templates.service role gerencia templates`, `public.messaging_settings.admin edita configuracao de mensageria`, `public.messaging_settings.equipe le configuracao de mensageria`, `public.messaging_settings.service role gerencia configuracao de mensageria`, `public.messaging_usage.equipe le uso de mensageria`, `public.messaging_usage.service role escreve uso de mensageria`, `public.notification_routes.admin edita rotas de notificacao`, `public.notification_routes.equipe le rotas de notificacao`, `public.notification_routes.service role gerencia rotas de notificacao`
- **tabelas** adicionado (4): `public.message_templates`, `public.messaging_settings`, `public.messaging_usage`, `public.notification_routes`
- **types/enums** alterado (1): `public.alert_type`

## 2026-11-23 21:13 UTC

- **colunas** adicionado (32): `public.notification_messages.alert_id`, `public.notification_messages.attempt`, `public.notification_messages.body_preview`, `public.notification_messages.channel`, `public.notification_messages.client_message_id`, `public.notification_messages.cost_cents`, `public.notification_messages.created_at`, `public.notification_messages.delivered_at`, `public.notification_messages.direction`, `public.notification_messages.driver_id`, `public.notification_messages.error_code`, `public.notification_messages.event`, `public.notification_messages.expires_at`, `public.notification_messages.failed_at`, `public.notification_messages.fallback_of`, `public.notification_messages.id`, `public.notification_messages.metadata`, `public.notification_messages.occurred_at`, `public.notification_messages.order_id`, `public.notification_messages.provider`, `public.notification_messages.provider_message_id`, `public.notification_messages.provider_sequence`, `public.notification_messages.read_at`, `public.notification_messages.recipient_phone`, `public.notification_messages.role`, `public.notification_messages.segments`, `public.notification_messages.sent_at`, `public.notification_messages.status`, `public.notification_messages.stop_id`, `public.notification_messages.template_key`, `public.notification_messages.template_version`, `public.notification_messages.updated_at`
- **constraints** adicionado (7): `public.notification_messages.notification_messages_alert_id_fkey`, `public.notification_messages.notification_messages_channel_check`, `public.notification_messages.notification_messages_direction_check`, `public.notification_messages.notification_messages_fallback_of_fkey`, `public.notification_messages.notification_messages_pkey`, `public.notification_messages.notification_messages_role_check`, `public.notification_messages.notification_messages_status_check`
- **cron jobs** adicionado (1): `30:notification_messages_scrub_bodies`
- **functions** adicionado (3): `public.notification_messages_scrub_bodies(p_keep_days integer)`, `public.notification_messages_touch()`, `public.notification_status_transition_allowed(p_from text, p_to text)`
- **functions** alterado (1): `public.has_role(_user_id uuid, _role app_role)`
- **grants** adicionado (2): `public.notification_messages:authenticated`, `public.notification_messages:service_role`
- **indexes** adicionado (7): `public.notification_messages_client_message_id_key`, `public.notification_messages_driver_created_idx`, `public.notification_messages_order_created_idx`, `public.notification_messages_pending_idx`, `public.notification_messages_pkey`, `public.notification_messages_provider_message_id_key`, `public.notification_messages_recipient_created_idx`
- **lints** adicionado (4): `fk_without_index:public.notification_messages.notification_messages_alert_id_fkey`, `fk_without_index:public.notification_messages.notification_messages_fallback_of_fkey`, `policy_auth_fn_not_wrapped:public.notification_messages.operator le ledger de mensagens`, `rpc_anon_executable:public.notification_messages_scrub_bodies(p_keep_days integer)`
- **migrations** adicionado (1): `20261125120000_notification_ledger`
- **policies (RLS)** adicionado (2): `public.notification_messages.operator le ledger de mensagens`, `public.notification_messages.service role escreve ledger de mensagens`
- **tabelas** adicionado (1): `public.notification_messages`
- **triggers** adicionado (1): `public.notification_messages.notification_messages_touch_trg`

## 2026-11-22 17:12 UTC

- **functions** alterado (1): `public.mark_job_failed(p_job_id uuid, p_error_message text, p_error_stack text)`

## 2026-11-22 14:17 UTC

- **colunas** adicionado (5): `public.geo_defaults.late_tolerance_min`, `public.notification_optouts.created_at`, `public.notification_optouts.created_by`, `public.notification_optouts.phone`, `public.notification_optouts.reason`
- **colunas** alterado (1): `public.permissions.module`
- **constraints** adicionado (2): `public.notification_optouts.notification_optouts_created_by_fkey`, `public.notification_optouts.notification_optouts_pkey`
- **cron jobs** adicionado (1): `29:check-driver-alerts`
- **functions** adicionado (4): `public.end_order_tracking(p_order_id uuid, p_reason text)`, `public.is_phone_opted_out(p_phone text)`, `public.normalize_br_phone(p_phone text)`, `public.trg_close_tracking_on_order_end()`
- **functions** alterado (5): `public.geo_emit_event(p_order_id uuid, p_driver_id uuid, p_event alert_type, p_stop_index integer, p_lat numeric, p_lng numeric, p_distance_m numeric, p_eta_min integer, p_title text, p_message text, p_enqueue boolean, p_metadata jsonb)`, `public.geo_evaluate_tracking()`, `public.geo_haversine_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)`, `public.geo_point_to_polyline_m(plat double precision, plng double precision, polyline jsonb)`, `public.has_permission(_user_id uuid, _permission_name text)`
- **grants** adicionado (2): `public.notification_optouts:authenticated`, `public.notification_optouts:service_role`
- **indexes** adicionado (1): `public.notification_optouts_pkey`
- **lints** adicionado (4): `fk_without_index:public.notification_optouts.notification_optouts_created_by_fkey`, `policy_auth_fn_not_wrapped:public.notification_optouts.admin gerencia opt-outs`, `rpc_anon_executable:public.end_order_tracking(p_order_id uuid, p_reason text)`, `rpc_anon_executable:public.is_phone_opted_out(p_phone text)`
- **migrations** adicionado (6): `20261122131000_geo_eta_delay`, `20261123190000_cron_check_driver_alerts`, `20261123190001_revoke_anon_geo_rpcs`, `20261123190002_geo_maps_permissions`, `20261123200000_optout_and_tracking_end`, `20261124120000_internal_alert_channels`
- **policies (RLS)** adicionado (2): `public.notification_optouts.admin gerencia opt-outs`, `public.notification_optouts.service role escreve opt-outs`
- **policies (RLS)** alterado (1): `public.geo_usage.geo_usage_read_manager`
- **tabelas** adicionado (1): `public.notification_optouts`
- **triggers** adicionado (1): `public.lalamove_orders.trg_close_tracking_on_order_end`

## 2026-11-22 12:19 UTC

- **functions** alterado (5): `public.add_job(p_type text, p_payload jsonb, p_priority integer, p_max_attempts integer, p_dedup_key text, p_metadata jsonb)`, `public.geo_budget_status()`, `public.geo_emit_event(p_order_id uuid, p_driver_id uuid, p_event alert_type, p_stop_index integer, p_lat numeric, p_lng numeric, p_distance_m numeric, p_eta_min integer, p_title text, p_message text, p_enqueue boolean, p_metadata jsonb)`, `public.has_permission(_user_id uuid, _permission_name text)`, `public.has_role(_user_id uuid, _role app_role)`
- **migrations** adicionado (1): `20261122111505_revoke_anon_geo_rpcs_v2_ledger_parity`

## 2026-11-22 11:12 UTC

- **functions** alterado (5): `public.geo_audit_config()`, `public.geo_budget_status()`, `public.geo_emit_event(p_order_id uuid, p_driver_id uuid, p_event alert_type, p_stop_index integer, p_lat numeric, p_lng numeric, p_distance_m numeric, p_eta_min integer, p_title text, p_message text, p_enqueue boolean, p_metadata jsonb)`, `public.geo_evaluate_tracking()`, `public.geo_usage_increment(p_provider text, p_function text, p_sku text, p_count integer)`
- **lints** removido (3): `rpc_anon_executable:public.geo_budget_status()`, `rpc_anon_executable:public.geo_emit_event(p_order_id uuid, p_driver_id uuid, p_event alert_type, p_stop_index integer, p_lat numeric, p_lng numeric, p_distance_m numeric, p_eta_min integer, p_title text, p_message text, p_enqueue boolean, p_metadata jsonb)`, `rpc_anon_executable:public.geo_usage_increment(p_provider text, p_function text, p_sku text, p_count integer)`
- **migrations** adicionado (1): `20261122110913_revoke_anon_geo_rpcs`

## 2026-11-22 05:13 UTC

- **functions** alterado (1): `public.geo_emit_event(p_order_id uuid, p_driver_id uuid, p_event alert_type, p_stop_index integer, p_lat numeric, p_lng numeric, p_distance_m numeric, p_eta_min integer, p_title text, p_message text, p_enqueue boolean, p_metadata jsonb)`

## 2026-11-22 02:19 UTC

- **colunas** adicionado (19): `public.cache_refresh_log.error_message`, `public.cache_refresh_log.id`, `public.cache_refresh_log.refresh_completed_at`, `public.cache_refresh_log.refresh_duration_ms`, `public.cache_refresh_log.refresh_started_at`, `public.cache_refresh_log.row_count`, `public.cache_refresh_log.status`, `public.cache_refresh_log.triggered_by`, `public.cache_refresh_log.view_name`, `public.job_queue_processing_log.duration_ms`, `public.job_queue_processing_log.failed`, `public.job_queue_processing_log.id`, `public.job_queue_processing_log.metadata`, `public.job_queue_processing_log.processed`, `public.job_queue_processing_log.run_at`, `public.job_queue_processing_log.skipped`, `public.job_queue_processing_log.succeeded`, `public.lalamove_orders.geocode_match_confidence`, `public.lalamove_stops.geocode_match_confidence`
- **constraints** adicionado (6): `public.cache_refresh_log.cache_refresh_log_pkey`, `public.cache_refresh_log.cache_refresh_log_status_check`, `public.job_queue_processing_log.job_queue_processing_log_pkey`, `public.lalamove_orders.lalamove_orders_delivery_place_id_prefix_chk`, `public.lalamove_orders.lalamove_orders_pickup_place_id_prefix_chk`, `public.lalamove_stops.lalamove_stops_place_id_prefix_chk`
- **functions** adicionado (3): `public.cache_view_count(p_view text)`, `public.cleanup_processing_logs()`, `public.refresh_cache_view(p_view_name text, p_triggered_by text)`
- **functions** removido (1): `public.refresh_cache_view(p_view_name text)`
- **functions** alterado (4): `public.get_next_jobs(p_limit integer, p_types text[])`, `public.has_role(_user_id uuid, _role app_role)`, `public.mark_job_processing(p_job_id uuid)`, `public.process_job_queue(p_limit integer)`
- **grants** adicionado (4): `public.cache_refresh_log:authenticated`, `public.cache_refresh_log:service_role`, `public.job_queue_processing_log:authenticated`, `public.job_queue_processing_log:service_role`
- **indexes** adicionado (8): `public.cache_refresh_log_pkey`, `public.idx_cache_refresh_log_running`, `public.idx_cache_refresh_log_status`, `public.idx_cache_refresh_log_view`, `public.idx_job_queue_created_by`, `public.idx_job_queue_processing_log_run_at`, `public.idx_order_geo_events_alert_id`, `public.job_queue_processing_log_pkey`
- **lints** adicionado (5): `policy_auth_fn_not_wrapped:public.cache_refresh_log.Admins read cache refresh log`, `policy_auth_fn_not_wrapped:public.job_queue_processing_log.Admins read job queue processing log`, `rpc_anon_executable:public.cache_view_count(p_view text)`, `rpc_anon_executable:public.cleanup_processing_logs()`, `rpc_anon_executable:public.refresh_cache_view(p_view_name text, p_triggered_by text)`
- **lints** removido (3): `fk_without_index:public.job_queue.job_queue_created_by_fkey`, `fk_without_index:public.order_geo_events.order_geo_events_alert_id_fkey`, `rpc_anon_executable:public.refresh_cache_view(p_view_name text)`
- **migrations** adicionado (6): `20261123130000_geo_price_list_skus_faltantes`, `20261123140000_geo_place_id_prefix_check`, `20261123150000_cache_refresh_log_restaurado`, `20261123160000_job_queue_processing_log`, `20261123170000_indices_fk_faltantes`, `20261123180000_geocode_match_confidence`
- **policies (RLS)** adicionado (2): `public.cache_refresh_log.Admins read cache refresh log`, `public.job_queue_processing_log.Admins read job queue processing log`
- **roles** adicionado (1): `cli_login_postgres`
- **tabelas** adicionado (2): `public.cache_refresh_log`, `public.job_queue_processing_log`
- **views** alterado (1): `public.cache_status`

## 2026-11-22 01:14 UTC

- **migrations** adicionado (3): `20261122005314_fix_alert_configs_anon_insert`, `20261122005320_fix_public_rls_bypass`, `20261122130200_alert_type_driver_assigned`

## 2026-11-22 00:36 UTC

- **colunas** alterado (1): `public.geo_settings.provider`
- **constraints** alterado (3): `public.geo_settings.geo_settings_fallback_provider_check`, `public.geo_settings.geo_settings_function_check`, `public.geo_settings.geo_settings_provider_check`
- **cron jobs** adicionado (1): `26:refresh-cache-views`
- **functions** alterado (7): `public.add_job(p_type text, p_payload jsonb, p_priority integer, p_max_attempts integer, p_dedup_key text, p_metadata jsonb)`, `public.geo_budget_status()`, `public.geo_emit_event(p_order_id uuid, p_driver_id uuid, p_event alert_type, p_stop_index integer, p_lat numeric, p_lng numeric, p_distance_m numeric, p_eta_min integer, p_title text, p_message text, p_enqueue boolean, p_metadata jsonb)`, `public.get_next_jobs(p_limit integer, p_types text[])`, `public.mark_job_processing(p_job_id uuid)`, `public.process_job_queue(p_limit integer)`, `public.refresh_cache_view(p_view_name text)`
- **realtime** removido (7): `supabase_realtime_messages_publication:realtime.messages_2026_08_28`, `supabase_realtime_messages_publication:realtime.messages_2026_08_29`, `supabase_realtime_messages_publication:realtime.messages_2026_08_30`, `supabase_realtime_messages_publication:realtime.messages_2026_08_31`, `supabase_realtime_messages_publication:realtime.messages_2026_09_01`, `supabase_realtime_messages_publication:realtime.messages_2026_09_02`, `supabase_realtime_messages_publication:realtime.messages_2026_09_03`

## 2026-11-21 23:12 UTC

- Snapshot inicial.

