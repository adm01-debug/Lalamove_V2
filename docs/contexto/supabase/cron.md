# Cron (pg_cron)

Horários em UTC. Execuções recentes em `cron-runs.md`.

| id | nome | schedule | ativo | database | usuário | comando |
|---|---|---|---|---|---|---|
| 1 | provision-tracking-partitions | `5 0 1 * *` | sim | postgres | postgres | `SELECT public.provision_tracking_partitions();` |
| 2 | prune-tracking-partitions | `20 0 2 * *` | sim | postgres | postgres | `SELECT public.prune_tracking_events_partitions(6);` |
| 4 | daily-cleanup-with-logging | `45 3 * * *` | sim | postgres | postgres | ` SELECT public.run_daily_cleanup_with_logging(); ` |
| 5 | cleanup-old-cron-logs | `15 4 * * 0` | sim | postgres | postgres | ` SELECT public.cleanup_old_cron_logs(); ` |
| 6 | cleanup-old-region-cache | `50 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_region_cache(90);` |
| 17 | geo-cache-prune | `15 3 * * *` | sim | postgres | postgres | `DELETE FROM public.geo_cache WHERE expires_at < now()` |
| 25 | geo-jobs-refresh | `1-59/5 * * * *` | sim | postgres | postgres | `SELECT public.refresh_geo_jobs();` |
| 26 | refresh-cache-views | `3 * * * *` | sim | postgres | postgres | `SELECT public.refresh_cache_view();` |
| 30 | notification_messages_scrub_bodies | `25 4 * * *` | sim | postgres | postgres | `SELECT public.notification_messages_scrub_bodies(90)` |
| 31 | geo-budget-notify | `0 */6 * * *` | sim | postgres | postgres | `SELECT public.geo_budget_notify_if_needed();` |
| 42 | check-driver-alerts | `*/2 * * * *` | sim | postgres | postgres | `select public.invoke_edge('check-driver-alerts')` |
| 43 | escalate-unacknowledged-alerts | `*/5 * * * *` | sim | postgres | postgres | `select public.invoke_edge('escalate-alerts')` |
| 44 | lalamove_uapi_token_refresh_hourly | `17 * * * *` | sim | postgres | postgres | `select public.invoke_edge('lalamove-token-refresh')` |
| 50 | cleanup_processing_logs_daily | `35 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_processing_logs();` |
| 51 | bitrix24_rotate_tokens_hourly | `5 * * * *` | sim | postgres | postgres | `select public.invoke_edge('rotate-tokens', '{}'::jsonb)` |
| 53 | process-job-queue | `* * * * *` | sim | postgres | postgres | `select public.process_job_queue(20);` |
| 54 | singu-sync-espelho | `5 * * * *` | sim | postgres | postgres | `SELECT public.invoke_edge('singu-sync');` |
| 55 | dp-sync-espelho | `7 6,18 * * *` | sim | postgres | postgres | `SELECT public.invoke_edge('dp-sync');` |
| 56 | web-vitals-retencao | `30 4 * * *` | sim | postgres | postgres | `SELECT public.limpar_web_vitals_antigas()` |
| 59 | lalamove-sync-active | `*/10 * * * *` | sim | postgres | postgres | `SELECT public.enqueue_lalamove_sync();` |
| 60 | lalamove-stale-order-monitor | `6-56/10 * * * *` | sim | postgres | postgres | `SELECT public.monitor_stale_active_orders();` |
| 61 | bitrix24-process-queue-drain | `*/5 * * * *` | sim | postgres | postgres | `SELECT public.invoke_edge('bitrix24-process-queue')          WHERE EXISTS (            SELECT 1 FROM public.bitrix24_sync WHERE sync_status = 'pending'          );` |
| 66 | cleanup_observability_logs_daily | `15 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_observability_logs(30, 14);` |
| 67 | rollup-contract-version-usage | `30 0 3 * *` | sim | postgres | postgres | `SELECT public.rollup_contract_version_usage(90);` |
| 69 | cleanup-old-job-queue | `20 3 * * *` | sim | postgres | postgres | `SELECT public.cleanup_old_jobs(30);` |
| 70 | cleanup-webauthn-challenges-daily | `40 3 * * *` | sim | postgres | postgres | `SELECT public.limpar_desafios_de_passkey_vencidos();` |
| 72 | cotacoes-vencidas | `*/5 * * * *` | sim | postgres | postgres | `SELECT public.marcar_cotacoes_vencidas();` |
| 77 | limpar_desafios_de_passkey_vencidos | `40 3 * * *` | sim | postgres | postgres | `SELECT public.limpar_desafios_de_passkey_vencidos();` |
