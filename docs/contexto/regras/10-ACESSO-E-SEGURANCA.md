# 10 · ACESSO E SEGURANÇA — quem pode o quê

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `b2454606a4` · branch `main` · 2026-12-21 14:42 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## Perfis / roles identificados

`admin`, `assistant`, `delivery_contact`, `denied`, `driver`, `granted`, `manager`, `operator`, `option`, `permission`, `role`, `service_role`, `string`, `user`, `viewer`

- Tabelas de perfil/permissão: `user_roles`, `permissions`, `role_permissions`
- Colunas de perfil: `user_roles.role` (public.app_role NOT NULL), `role_permissions.role` (app_role NOT NULL), `notification_messages.role` (text NOT NULL CHECK (role IN ('driver','pickup_contact','delivery_contact','internal'))), `message_templates.role` (text NOT NULL DEFAULT 'driver' CHECK (role IN ('driver','supplier','customer','internal'))), `notification_routes.role` (text NOT NULL CHECK (role IN ('driver','supplier','customer','internal'))), `acesso_papeis.papel` (text not null check (length(btrim(papel)) between 1 and 120)), `tarefa_papeis_vagos.papel` (text not null)
- Claims do JWT usados em políticas/funções: `aal`
- Funções usadas dentro de políticas RLS (a regra real está no corpo delas — veja `06`): `can_run_db_diagnostics`, `has_permission`, `has_role`, `tarefas_meu_colaborador_id`, `tarefas_pode`, `tarefas_pode_na_tarefa`, `tarefas_pode_ver_quadro`, `uid`

## Matriz tabela × operação → quem pode (derivada das políticas RLS)

| Tabela | RLS | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|---|
| `acesso_papeis` | enabled | authenticated: colaborador_id = public.tarefas_meu_colaborador_id() | — | — | — |
| `acesso_usuario` | enabled | authenticated: auth_user_id = auth.uid() | — | — | — |
| `active_tracking` | enabled | authenticated: public.has_role(auth.uid(), 'viewer'::app_role)<br>public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true |
| `alert_configurations` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)<br>authenticated: public.has_role(auth.uid(), 'viewer'::app_role) | authenticated: (public.has_role(auth.uid(), 'admin'::public.app_role) or public.has_role(auth.uid(), 'manager'::public.app_role)) and public | authenticated: (public.has_role(auth.uid(), 'admin'::public.app_role) or public.has_role(auth.uid(), 'manager'::public.app_role)) and public | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() |
| `alert_dedup` | enabled | public: has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') | — | — | — |
| `alerts` | enabled | authenticated: public.has_role(auth.uid(), 'viewer'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true |
| `alerts_sent` | enabled | public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true |
| `audit_log` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) | — | — | — |
| `auth.users` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `auth_logs` | enabled | public: auth.uid() = user_id<br>public: public.has_role(auth.uid(), 'admin') | — | — | — |
| `bitrix24_activities` | enabled | public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') |
| `bitrix24_spa_sync` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'manager'::app_role) | — | — | — |
| `bitrix24_stage_mappings` | enabled | public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') |
| `bitrix24_sync` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') |
| `bitrix24_tokens` | enabled | public: has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `blocked_ips` | enabled | public: public.has_role(auth.uid(), 'admin')<br>public: public.has_role(auth.uid(), 'manager') | public: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin') |
| `cache_refresh_log` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) | — | — | — |
| `chave_mestra_alvo` | enabled | — | — | — | — |
| `chave_mestra_registro` | enabled | — | — | — | — |
| `contacts` | enabled | public: auth.uid() = owner_id | public: auth.uid() = owner_id | public: auth.uid() = owner_id | public: auth.uid() = owner_id |
| `contract_version_usage` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `contract_version_usage_monthly` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `cron_job_logs` | enabled | public: has_role(auth.uid(), 'admin'::app_role) | — | — | — |
| `driver_approval_queue` | enabled | authenticated: public.has_role(auth.uid(), 'viewer'::app_role)<br>public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true |
| `driver_evaluations` | enabled | public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)<br>authenticated: public.has_role(auth.uid(), 'viewer'::app_role) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') |
| `driver_incidents` | enabled | authenticated: public.has_role(auth.uid(), 'viewer'::app_role)<br>public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true |
| `driver_locations` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)<br>authenticated: has_role(auth.uid(), 'operator'::app_role) AND EXISTS ( SELECT 1 FROM public.active_tracking at WHERE at.id = driver_location | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') |
| `drivers` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)<br>authenticated: has_role(auth.uid(), 'operator'::app_role)<br>authenticated: public.has_role(auth.uid(), 'viewer'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true |
| `edge_secrets` | enabled | — | — | — | — |
| `email_verifications` | enabled | public: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `evento_destinos` | enabled | — | — | — | — |
| `evento_inbox` | enabled | — | — | — | — |
| `evento_publicacao_falha` | enabled | — | — | — | — |
| `ext_cargos` | enabled | authenticated: true | — | — | — |
| `ext_colaboradores` | enabled | authenticated: true | — | — | — |
| `ext_contatos` | enabled | authenticated: true | — | — | — |
| `ext_departamentos` | enabled | authenticated: true | — | — | — |
| `ext_empresas` | enabled | authenticated: true | — | — | — |
| `ext_fornecedores` | enabled | authenticated: true | — | — | — |
| `ext_transportadoras` | enabled | authenticated: true | — | — | — |
| `feature_flags` | enabled | public: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin' AND ur.is_active = true )<br>authenticated: true | public: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin' AND ur.is_active = true ) | public: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin' AND ur.is_active = true ) | public: EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin' AND ur.is_active = true ) |
| `fixture_route_curitiba` | não encontrado | sem RLS | sem RLS | sem RLS | sem RLS |
| `geo_blocks` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()<br>authenticated: public.has_role(auth.uid(), 'manager'::public.app_role) and public.current_aal2() | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() |
| `geo_budget` | enabled | — | — | — | — |
| `geo_cache` | enabled | — | — | — | — |
| `geo_defaults` | enabled | — | — | — | — |
| `geo_price_list` | enabled | — | — | — | — |
| `geo_settings` | enabled | — | — | — | — |
| `geo_usage` | enabled | public: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_permission(auth.uid(), 'maps.usage.read | — | — | — |
| `ip_whitelist` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() |
| `job_queue` | enabled | service_role: true<br>authenticated: public.has_role(auth.uid(), 'admin'::app_role)<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) | service_role: true | service_role: true | service_role: true |
| `job_queue_processing_log` | enabled | — | — | — | — |
| `lalamove_order_replacements` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'manager'::app_role) OR public.has_role(auth.ui | — | — | authenticated: public.has_role(auth.uid(), 'admin'::app_role) |
| `lalamove_orders` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)<br>authenticated: has_role(auth.uid(), 'operator'::app_role)<br>authenticated: public.has_role(auth.uid(), 'viewer'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true |
| `lalamove_priority_fee_history` | enabled | public: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') | public: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | — | — |
| `lalamove_quotations` | enabled | authenticated: created_by = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid()), 'ma | — | — | — |
| `lalamove_rate_limits` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') | — | — |
| `lalamove_status_history` | enabled | authenticated: public.has_role(auth.uid(), 'viewer'::app_role)<br>public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true |
| `lalamove_stop_proofs` | enabled | authenticated: has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')<br>authenticated: has_role(auth.uid(),'operator') | authenticated: has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') OR has_role(auth.uid(),'operator') | authenticated: has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') | authenticated: has_role(auth.uid(),'admin') |
| `lalamove_stops` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)<br>authenticated: has_role(auth.uid(), 'operator'::app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true |
| `lalamove_uapi_sessions` | forced | — | — | — | — |
| `lalamove_uapi_snapshot` | enabled | authenticated: public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public<br>service_role: true | service_role: true | service_role: true | service_role: true |
| `lalamove_uapi_statement_item` | enabled | — | — | — | — |
| `lalamove_uapi_write_queue` | enabled | public: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') OR public. | — | — | — |
| `lalamove_webhook_config` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) | authenticated: public.has_role(auth.uid(), 'admin'::app_role) |
| `login_attempts` | enabled | public: has_role(auth.uid(), 'admin'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) | public: has_role(auth.uid(), 'admin'::app_role) |
| `map_settings_overrides` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `mcp_diagnostics_grants` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') | authenticated: public.has_role(auth.uid(), 'admin') |
| `message_templates` | enabled | authenticated: public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true |
| `messaging_settings` | enabled | authenticated: public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public<br>service_role: true<br>authenticated: public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2() | service_role: true<br>authenticated: public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2() | service_role: true<br>authenticated: public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2() | service_role: true<br>authenticated: public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2() |
| `messaging_usage` | enabled | authenticated: public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public<br>service_role: true | service_role: true | service_role: true | service_role: true |
| `mfa_sessions` | enabled | authenticated: auth.uid() = user_id<br>public: auth.uid() = user_id | authenticated: auth.uid() = user_id<br>authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id<br>authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')<br>authenticated: auth.uid() = user_id |
| `new_device_alerts` | enabled | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') |
| `notification_messages` | enabled | authenticated: public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public<br>service_role: true | service_role: true | service_role: true | service_role: true |
| `notification_optouts` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true |
| `notification_routes` | enabled | authenticated: public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public<br>authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role)<br>service_role: true |
| `order_geo_events` | enabled | public: auth.role() = 'authenticated' | — | — | — |
| `outbox` | enabled | — | — | — | — |
| `outbox_entregas` | enabled | — | — | — | — |
| `password_reset_requests` | enabled | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() | authenticated: user_email = (SELECT email FROM auth.users WHERE id = auth.uid()) | authenticated: public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2() | — |
| `password_reset_tokens` | enabled | public: auth.uid() = user_id<br>public: auth.uid() = user_id | authenticated: auth.uid() = user_id | — | authenticated: public.has_role(auth.uid(), 'admin') |
| `permissions` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2() | authenticated: public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2() | authenticated: public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2() |
| `query_telemetry` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: has_role(auth.uid(), 'manager'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role)<br>authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_ | authenticated: has_role(auth.uid(), 'admin'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) |
| `rate_limit_logs` | enabled | public: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | — | — | — |
| `region_cache` | enabled | authenticated: true | authenticated: length(btrim(coord_key)) BETWEEN 1 AND 100 AND length(btrim(region)) BETWEEN 1 AND 200 | — | — |
| `regras_tarefa` | enabled | authenticated: public.tarefas_meu_colaborador_id() is not null | — | — | — |
| `report_presets` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `risk_rules` | enabled | public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)<br>authenticated: public.has_role(auth.uid(), 'viewer'::app_role) | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') |
| `role_permissions` | enabled | public: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | public: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin') | public: public.has_role(auth.uid(), 'admin')<br>authenticated: public.has_role(auth.uid(), 'admin') |
| `runtime_error_logs` | enabled | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) | authenticated: auth.uid() IS NOT NULL | authenticated: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) | authenticated: has_role(auth.uid(), 'admin'::app_role) |
| `saved_filters` | enabled | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id | public: auth.uid() = user_id |
| `security_test_logs` | enabled | authenticated: public.has_role(auth.uid(), 'admin') | — | — | — |
| `system_logs` | enabled | public: auth.uid() IS NOT NULL | public: true | — | — |
| `tarefa_anexos` | enabled | authenticated: public.tarefas_pode_na_tarefa('ler', tarefa_id) | authenticated: enviado_por_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('editar', tarefa_id) | — | — |
| `tarefa_carteira` | enabled | — | — | — | — |
| `tarefa_checklist` | enabled | authenticated: public.tarefas_pode_na_tarefa('ler', tarefa_id) | authenticated: public.tarefas_pode_na_tarefa('editar', tarefa_id) | authenticated: public.tarefas_pode_na_tarefa('editar', tarefa_id) | — |
| `tarefa_colunas` | enabled | authenticated: public.tarefas_pode_ver_quadro(quadro_id) | — | — | — |
| `tarefa_comentarios` | enabled | authenticated: public.tarefas_pode_na_tarefa('ler', tarefa_id) | authenticated: autor_tipo = 'pessoa' and robo_id is null and autor_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_taref | — | — |
| `tarefa_config` | enabled | authenticated: public.tarefas_meu_colaborador_id() is not null | — | — | — |
| `tarefa_eventos` | enabled | authenticated: public.tarefas_pode_na_tarefa('ler', tarefa_id) | — | — | — |
| `tarefa_feriados` | enabled | authenticated: removido_em is null | — | — | — |
| `tarefa_inbox` | enabled | — | — | — | — |
| `tarefa_modelos_aviso` | enabled | authenticated: public.tarefas_meu_colaborador_id() is not null | — | — | — |
| `tarefa_motivos_cancelamento` | enabled | authenticated: case when quadro_id is null then public.tarefas_meu_colaborador_id() is not null else public.tarefas_pode_ver_quadro(quadro_i | — | — | — |
| `tarefa_papeis_vagos` | enabled | — | — | — | — |
| `tarefa_quadros` | enabled | authenticated: public.tarefas_pode_ver_quadro(id) | — | — | — |
| `tarefa_robo_execucoes` | enabled | authenticated: exists (select 1 from public.tarefa_robos r where r.id = robo_id) | — | — | — |
| `tarefa_robo_passos` | enabled | authenticated: exists (select 1 from public.tarefa_robo_execucoes e where e.id = execucao_id) | — | — | — |
| `tarefa_robo_versoes` | enabled | authenticated: exists (select 1 from public.tarefa_robos r where r.id = robo_id) | — | — | — |
| `tarefa_robos` | enabled | authenticated: quadro_id is not null and public.tarefas_pode_ver_quadro(quadro_id) | — | — | — |
| `tarefa_rodizio_posicao` | enabled | — | — | — | — |
| `tarefa_times_dp` | enabled | authenticated: public.tarefas_meu_colaborador_id() is not null | — | — | — |
| `tarefas` | enabled | authenticated: public.tarefas_pode('ler', responsavel_id, criado_por_id, time_id) | authenticated: criado_por_id = public.tarefas_meu_colaborador_id() and regra_id is null and conclusao = 'manual' and (chave_idempotencia is  | authenticated: public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id) | — |
| `tracking_events` | enabled | public: auth.role() = 'authenticated'<br>public: auth.role() = 'authenticated'<br>public: has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)<br>service_role: true | public: auth.role() = 'authenticated'<br>authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin')<br>service_role: true |
| `user_devices` | enabled | authenticated: auth.uid() = user_id<br>authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id<br>authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')<br>authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')<br>authenticated: auth.uid() = user_id |
| `user_passkeys` | enabled | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') |
| `user_preferences` | enabled | authenticated: user_id = auth.uid() | authenticated: user_id = auth.uid() | authenticated: user_id = auth.uid() | authenticated: user_id = auth.uid() |
| `user_roles` | enabled | service_role: true<br>authenticated: auth.uid() = user_id or public.has_role(auth.uid(), 'admin'::public.app_role) | authenticated: public.has_role(auth.uid(), 'admin') AND public.is_aal2()<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') AND public.is_aal2()<br>service_role: true | authenticated: public.has_role(auth.uid(), 'admin') AND public.is_aal2()<br>service_role: true |
| `web_vitals` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | — | — | — |
| `webauthn_challenges` | enabled | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') | authenticated: auth.uid() = user_id<br>authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id | authenticated: auth.uid() = user_id OR public.has_role(auth.uid(), 'admin') |
| `webhook_events` | enabled | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'viewer') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') | authenticated: public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') | authenticated: public.has_role(auth.uid(), 'admin') |

> `—` com RLS ligado = ninguém além de service_role. `sem RLS` = qualquer chave anon lê/escreve tudo.

## Onde o RLS é IGNORADO (service_role) — 247 arquivo(s)

- `scripts/ai-context/cenarios.mjs`
- `scripts/ai-context/gerar.mjs`
- `scripts/ai-context/gerar.unit.mjs`
- `scripts/ci/check-bundle-secrets.mjs`
- `scripts/ci/check-bundle-secrets.unit.mjs`
- `scripts/ci/check-migrations-least-privilege.unit.mjs`
- `scripts/ci/check-pr-workflow-secrets.unit.mjs`
- `scripts/ci/vercel-env-baseline.mjs`
- `scripts/ci/vercel-env-baseline.unit.mjs`
- `scripts/contratos/gerar-openapi.ts`
- `scripts/db-audit/check-grants-fresh.mjs`
- `scripts/db-audit/check-grants-fresh.test.mjs`
- `scripts/db-audit/grants-baseline.sql`
- `scripts/db-audit/register-migration.test.mjs`
- `scripts/eslint/no-secret-compare.js`
- `scripts/inventario/gerar-banco.mjs`
- `scripts/legacy/apply-dashboard-fixes.ts`
- `scripts/legacy/apply-final-sql.ts`
- `scripts/legacy/apply-rls-fix.ts`
- `scripts/legacy/apply-rls-via-pg.ts`
- `scripts/legacy/apply-via-management-api.ts`
- `scripts/legacy/check-permissions.ts`
- `scripts/legacy/diagnose-rpc.ts`
- `scripts/legacy/fix-admin-role-active.ts`
- `scripts/legacy/fix-dashboard-via-api.ts`
- `scripts/legacy/fix-rpc-functions.ts`
- `scripts/legacy/list-tables-v2.ts`
- `scripts/legacy/list-tables.ts`
- `scripts/legacy/seed-contacts.ts`
- `scripts/legacy/set-user-admin.ts`
- `scripts/legacy/test-after-fix.ts`
- `scripts/legacy/test-user-permissions.ts`
- `scripts/regras_negocio/generate.py`
- `scripts/restore-drill-stub.sql`
- `scripts/seed-database.ts`
- `scripts/supabase_snapshot/snapshot.py`
- `scripts/uapi-collector/collect.mjs`
- `src/contracts/schemas.generated.ts`
- `src/hooks/jobQueueButtons.test.ts`
- `src/hooks/useJobQueue.ts`
- `supabase/functions/_shared/auth.test.ts`
- `supabase/functions/_shared/auth.ts`
- `supabase/functions/_shared/callerId.test.ts`
- `supabase/functions/_shared/callerId.ts`
- `supabase/functions/_shared/dispatcher.test.ts`
- `supabase/functions/_shared/dispatcher.ts`
- `supabase/functions/_shared/promo-tarefas/bancoSupabase.ts`
- `supabase/functions/_shared/promo-tarefas/eventos.ts`
- `supabase/functions/_shared/queryTelemetry.ts`
- `supabase/functions/_shared/schemas.ts`
- `supabase/functions/_shared/telemetry.ts`
- `supabase/functions/bitrix24-oauth-callback/index.ts`
- `supabase/functions/bitrix24-process-queue/index.ts`
- `supabase/functions/bitrix24-spa-sync/index.ts`
- `supabase/functions/bitrix24-sync/index.ts`
- `supabase/functions/check-driver-alerts/index.ts`
- `supabase/functions/check-external-api/index.ts`
- `supabase/functions/dp-sync/index.ts`
- `supabase/functions/escalate-alerts/index.ts`
- `supabase/functions/evaluate-driver/index.ts`
- `supabase/functions/eventos-inbox/index.ts`
- `supabase/functions/external-companies/index.ts`
- `supabase/functions/external-db-bridge/index.test.ts`
- `supabase/functions/external-db-bridge/index.ts`
- `supabase/functions/geo-admin/index.ts`
- `supabase/functions/geo-gateway/index.ts`
- `supabase/functions/geo-gateway/metering.ts`
- `supabase/functions/geo-gateway/rate-limit.test.ts`
- `supabase/functions/geo-gateway/rate-limit.ts`
- `supabase/functions/job-worker/index.ts`
- `supabase/functions/lalamove-api/fetch-timeout.test.ts`
- `supabase/functions/lalamove-api/geocode-fallback.test.ts`
- `supabase/functions/lalamove-api/geocode-fallback.ts`
- `supabase/functions/lalamove-api/index.ts`
- `supabase/functions/lalamove-gateway/index.ts`
- `supabase/functions/lalamove-gateway/route.test.ts`
- `supabase/functions/lalamove-token-refresh/index.ts`
- `supabase/functions/lalamove-uapi/index.ts`
- `supabase/functions/lalamove-webhook/index.ts`
- `supabase/functions/lalamove-webhook/signatureAggregate.ts`
- `supabase/functions/llm-wh/index.ts`
- `supabase/functions/login-guard/index.ts`
- `supabase/functions/mfa-session-log/index.ts`
- `supabase/functions/new-device-alert/authorize.test.ts`
- `supabase/functions/new-device-alert/authorize.ts`
- `supabase/functions/new-device-alert/index.ts`
- `supabase/functions/passkey-login/index.ts`
- `supabase/functions/passkey-register/index.ts`
- `supabase/functions/password-reset-request/index.ts`
- `supabase/functions/rotate-tokens/index.ts`
- `supabase/functions/route-analyzer/gate.test.ts`
- `supabase/functions/route-analyzer/gate.ts`
- `supabase/functions/route-analyzer/index.ts`
- `supabase/functions/send-manual-message/index.ts`
- `supabase/functions/send-notification/escalation.test.ts`
- `supabase/functions/send-notification/escalation.ts`
- `supabase/functions/send-notification/index.ts`
- `supabase/functions/send-notification/quiet-hours-payload.test.ts`
- `supabase/functions/send-notification/quiet-hours-payload.ts`
- `supabase/functions/simulate-driver-movement/index.ts`
- `supabase/functions/singu-sync/index.ts`
- `supabase/functions/sms-callback/index.ts`
- `supabase/functions/test-notification/index.ts`
- `supabase/functions/web-vitals/index.ts`
- `supabase/functions/zapp-callback/index.ts`
- `supabase/migrations/20251224143803_3b1f0374-1b95-4fba-a31b-f44a9fd14494.sql`
- `supabase/migrations/20251226000003_create_job_queue.sql`
- `supabase/migrations/20251226010000_create_job_queue_system.sql`
- `supabase/migrations/20251226010001_configure_pg_cron.sql`
- `supabase/migrations/20251226015000_create_geo_blocks.sql`
- `supabase/migrations/20251226020000_create_materialized_views_cache.sql`
- `supabase/migrations/20260315151153_789547cf-e79d-4291-8123-61567f7973e1.sql`
- `supabase/migrations/20260628122429_d14ba247-4805-46fb-b2e6-ffcd95780937.sql`
- `supabase/migrations/20260711184027_e973dd91-92eb-4403-bb93-065601d4ec41.sql`
- `supabase/migrations/20260711184057_d6d0f25c-fc2c-42de-8d74-9808acd92b19.sql`
- `supabase/migrations/20260711184140_78845ae2-2e63-4f1a-a1bc-c8a1bb09f674.sql`
- `supabase/migrations/20260711192431_6df39da5-eab7-41bd-8d4e-f6f7ad4e777e.sql`
- `supabase/migrations/20260711192632_782b3feb-4233-4a31-85ae-def6a74cec82.sql`
- `supabase/migrations/20260711194632_e6def1eb-1b3c-487f-978f-b0774a8201af.sql`
- `supabase/migrations/20260712191718_936be1d2-95d1-4a12-95c0-77802fd64e45.sql`
- `supabase/migrations/20260712195355_29d8addb-637f-453a-a340-408fab3d621b.sql`
- `supabase/migrations/20260712195426_4e8118ed-6c2f-468d-b9c8-97fe03b68699.sql`
- `supabase/migrations/20260712200200_f26229c4-ce82-4a11-852d-d8ecbe008bd7.sql`
- `supabase/migrations/20260712203139_ac2eea0c-120f-43d8-8143-3e934e000937.sql`
- `supabase/migrations/20260712210005_0d0643ec-c577-49fe-ac52-754f22ba4313.sql`
- `supabase/migrations/20260712210038_deb4d82e-1532-4439-9a20-077335b54d85.sql`
- `supabase/migrations/20260712210401_7554d7e4-c7b0-45ec-8e62-f80b19fc5442.sql`
- `supabase/migrations/20260712210434_a522499f-88f7-4ebe-a1c3-dfb7c871bbc7.sql`
- `supabase/migrations/20260712210528_5bf7c8cd-b3b0-4d52-a28d-d35509eb61e3.sql`
- `supabase/migrations/20260712210653_6e89d2ad-c5be-4089-8af5-661a47ae8899.sql`
- `supabase/migrations/20260712210839_a6eba501-0f18-4cb0-b05b-6165c838d372.sql`
- `supabase/migrations/20260712221144_f9eda2dc-4805-4cce-b99b-e3d2826ca6cb.sql`
- `supabase/migrations/20260712221208_4c54c437-4070-405c-9a74-a94618f2dad6.sql`
- `supabase/migrations/20260712221542_22951b4b-037d-40f6-8a89-3bd46e8c7049.sql`
- `supabase/migrations/20260712231241_f7f824c7-4bd9-4648-812b-9aa57732088c.sql`
- `supabase/migrations/20260713105232_bcde1a1f-2639-4851-a868-1c9f2fbf028f.sql`
- `supabase/migrations/20260713110319_357ba0d5-076c-4a09-a46e-2816d7df2703.sql`
- `supabase/migrations/20260713110813_492a40d2-76f6-4742-b8bf-402a9a4fa170.sql`
- `supabase/migrations/20260715141724_4ed09f90-e325-4765-8e86-4a609bf02b58.sql`
- `supabase/migrations/20260715164406_77606d9a-be67-4be6-b857-f0e760d12491.sql`
- `supabase/migrations/20260715180743_121a06c6-5bc9-4f5e-94f2-f2d8e7a11c4d.sql`
- `supabase/migrations/20260715184538_b9d1dde2-5dfd-41f8-87f9-e4017f5a2acf.sql`
- `supabase/migrations/20260723122332_c21c9304-eed8-478e-a96e-274111e49528.sql`
- `supabase/migrations/20260723130425_76481d2c-7b89-4ed7-9e3c-b89a98051ac3.sql`
- `supabase/migrations/20260723131806_a3854e60-0935-4d4c-be8a-51b57157d413.sql`
- `supabase/migrations/20260723133439_622ac986-0c37-4560-84ca-de587b0496cc.sql`
- `supabase/migrations/20260723135010_e3a23b59-7351-4ad8-afaf-6c2a3af32f23.sql`
- `supabase/migrations/20260723174310_cda85f06-6820-474f-ba32-909ff8ce703d.sql`
- `supabase/migrations/20260723174521_e57bfc01-fd6e-45e2-b2bb-a4464a64c800.sql`
- `supabase/migrations/20260723174804_fdc57530-908c-4784-9758-01d59f616f3b.sql`
- … +97 (lista completa em `context.json`)

## Funções SQL `SECURITY DEFINER` (rodam com privilégio do dono, ignoram RLS)

- `acknowledge_alert`
- `admin_assign_user_role`
- `admin_list_user_roles`
- `admin_revoke_user_role`
- `alertas_email_sem_chave`
- `aprovar_motorista_da_fila`
- `auditar_decisao_da_fila`
- `cache_view_count`
- `can_run_db_diagnostics`
- `check_login_lockout`
- `check_login_lockout_v2`
- `check_network_access`
- `claim_alert_notification`
- `classificar_motorista_da_fila`
- `cleanup_expired_tokens`
- `cleanup_old_audit_logs`
- `cleanup_old_cron_logs`
- `cleanup_old_login_attempts`
- `cleanup_old_observability_logs`
- `cleanup_old_region_cache`
- `cleanup_old_system_logs`
- `cleanup_processing_logs`
- `clear_login_attempts`
- `create_audit_log`
- `devolver_bitrix24_sync_travado`
- `driver_stats_manager`
- `edge_secret`
- `email_has_account`
- `end_order_tracking`
- `enfileirar_atividade_bitrix24`
- `enfileirar_job`
- `enfileirar_sync_de_pedidos_ativos_antigos`
- `enqueue_lalamove_sync`
- `ensure_tracking_events_partition`
- `eventos_finalizar`
- `eventos_publicar`
- `eventos_receber`
- `eventos_reenfileirar`
- `eventos_reenviar_janela`
- `eventos_reprocessar_entrada`
- `eventos_republicar_sem_destino`
- `eventos_reservar_lote`
- `exigir_papel_de_aprovacao`
- `geo_audit_config`
- `geo_budget_notify_if_needed`
- `geo_budget_status`
- `geo_emit_event`
- `geo_evaluate_tracking`
- `geo_usage_increment`
- `get_active_uapi_token`
- `get_contract_v1_sunset_readiness`
- `get_cron_jobs_health`
- `get_cron_jobs_status`
- `get_current_user_role`
- `get_http_cron_health`
- `get_pending_escalations`
- `get_user_permissions`
- `get_user_roles`
- `has_permission`
- `has_role`
- `increment_contract_usage`
- `invalidate_old_tokens`
- `invoke_edge`
- `is_aal2`
- `is_country_blocked`
- `is_ip_blocked`
- `is_ip_whitelisted`
- `is_known_device`
- `is_phone_opted_out`
- `is_token_valid`
- `lgpd_esquecer_telefone`
- `limpar_desafios_de_passkey_vencidos`
- `limpar_web_vitals_antigas`
- `limpar_webhook_events_antigos`
- `listar_operadores_mensagem`
- `log_mfa_session`
- `marcar_cotacoes_vencidas`
- `mcp_exec`
- `mcp_exec_many`
- `mcp_introspect`
- `messaging_month_cost_cents`
- `monitor_stale_active_orders`
- `notification_messages_scrub_bodies`
- `notify_lalamove_quota_low`
- `notify_webhook_security_event`
- `pause_cron_job`
- `pedir_desafio_de_passkey`
- `process_job_queue`
- `promo_tarefas_agenda_saude`
- `provision_tracking_partitions`
- `prune_tracking_events_partitions`
- `record_blocked_attempt`
- `record_failed_login`
- `record_failed_login_v2`
- `record_messaging_usage`
- `refresh_cache_view`
- `refresh_geo_jobs`
- `rejeitar_motorista_da_fila`
- `resolve_alerts_por_titulo`
- `resume_cron_job`
- `retry_job`
- `rollup_contract_version_usage`
- `run_daily_cleanup`
- `run_daily_cleanup_with_logging`
- `run_rls_security_audit`
- `sanitize_auth_log_metadata`
- `set_token_expiration`
- `tarefas_abrir_papel_vago`
- `tarefas_api_atualizar`
- `tarefas_api_listar`
- `tarefas_aplicar_acesso`
- `tarefas_aplicar_carteira`
- `tarefas_aplicar_colaborador`
- `tarefas_avaliar_condicao`
- `tarefas_avaliar_folha`
- `tarefas_condicao_data`
- `tarefas_conferir_checklist`
- `tarefas_conferir_coluna`
- `tarefas_conferir_fechamento`
- `tarefas_config`
- `tarefas_cronometro`
- `tarefas_disponivel`
- `tarefas_eh_dia_util`
- `tarefas_fechar_papeis_preenchidos`
- `tarefas_horas_uteis_entre`
- `tarefas_meu_colaborador_id`
- `tarefas_ocupantes`
- `tarefas_pode`
- `tarefas_pode_mudar_prazo`
- `tarefas_pode_na_tarefa`
- `tarefas_pode_no_anexo`
- `tarefas_pode_ver_quadro`
- `tarefas_prazo_horas_uteis`
- `tarefas_processar_evento`
- `tarefas_publicar_ponte`
- `tarefas_registrar_evento`
- `tarefas_resolver_responsavel`
- `tarefas_robo_acao`
- `tarefas_robo_antes_de_gravar`
- `tarefas_robo_enfileirar`
- `tarefas_robo_executar`
- `tarefas_robo_guardar_versao`
- `tarefas_robos_disparar`
- `tarefas_robos_disparar_comentario`
- `tarefas_robos_reprocessar`
- `tarefas_robos_rodar`
- `tarefas_rodizio_escolher`
- `tarefas_varrer_atrasos`
- `trg_close_tracking_on_order_end`
- `trigger_bitrix24_sync`
- `upsert_runtime_error`
- `use_reset_token`
- `web_vitals_resumo`

## Edge functions públicas (sem JWT — qualquer um chama)

- `lalamove-uapi`
- `mcp-query`
- `lalamove-webhook`
- `llm-wh`
- `bitrix24-oauth-callback`
- `login-guard`
- `telemetry-csp-report`
- `web-vitals`
- `sms-callback`
- `zapp-callback`
- `bitrix24-process-queue`
- `check-driver-alerts`
- `escalate-alerts`
- `evaluate-driver`
- `new-device-alert`
- `password-reset-request`
- `eventos-inbox`

## Rotas protegidas no front

| Rota | Guard | Roles | Arquivo |
|---|---|---|---|
| / | ProtectedRoute | viewer | `src/App.tsx` |
| /${n | ProtectedRoute | operator | `scripts/ui-audit/layout-guard.unit.mjs` |
| /${pick([ | ProtectedRoute |  | `scripts/ai-context/cenarios.mjs` |
| /alert-configurations | ProtectedRoute | manager | `src/App.tsx` |
| /alerts | ProtectedRoute | operator | `src/App.tsx` |
| /analytics | ProtectedRoute | viewer | `src/App.tsx` |
| /approvals | ProtectedRoute | manager | `src/App.tsx` |
| /bitrix24 | ProtectedRoute | manager | `src/App.tsx` |
| /cache-monitoring | ProtectedRoute | manager | `src/App.tsx` |
| /contacts | ProtectedRoute | operator | `src/App.tsx` |
| /delivery-metrics | ProtectedRoute | viewer | `src/App.tsx` |
| /drivers | ProtectedRoute | operator | `src/App.tsx` |
| /error-monitoring | ProtectedRoute | manager | `src/App.tsx` |
| /evaluations | ProtectedRoute | operator | `src/App.tsx` |
| /external-data | ProtectedRoute | manager | `src/App.tsx` |
| /geo-blocking | ProtectedRoute | admin | `src/App.tsx` |
| /heatmap | ProtectedRoute | viewer | `src/App.tsx` |
| /incidents | ProtectedRoute | operator | `src/App.tsx` |
| /ip-whitelist | ProtectedRoute | admin | `src/App.tsx` |
| /job-queue | ProtectedRoute | manager | `src/App.tsx` |
| /lalamove-operacoes | ProtectedRoute | operator | `src/App.tsx` |
| /lalamove-quota | ProtectedRoute | admin | `src/App.tsx` |
| /live-map | ProtectedRoute | viewer | `src/App.tsx` |
| /map-tools | ProtectedRoute | manager | `src/App.tsx` |
| /metrics | ProtectedRoute | viewer | `src/App.tsx` |
| /notification-history | ProtectedRoute | viewer | `src/App.tsx` |
| /orders | ProtectedRoute | operator | `scripts/ai-context/gerar.unit.mjs` |
| /orders | ProtectedRoute | operator | `src/App.tsx` |
| /password-reset-approvals | ProtectedRoute | admin | `src/App.tsx` |
| /performance | ProtectedRoute | manager | `src/App.tsx` |
| /permissions | ProtectedRoute | admin | `src/App.tsx` |
| /preferences | ProtectedRoute | viewer | `src/App.tsx` |
| /profile | ProtectedRoute | viewer | `src/App.tsx` |
| /protected | ProtectedRoute |  | `src/components/auth/ProtectedRoute.test.tsx` |
| /rate-limiting | ProtectedRoute | admin | `src/App.tsx` |
| /reports | ProtectedRoute | viewer | `src/App.tsx` |
| /reports/advanced | ProtectedRoute | viewer | `src/App.tsx` |
| /risk-rules | ProtectedRoute | manager | `src/App.tsx` |
| /roles | ProtectedRoute | admin | `scripts/ai-context/gerar.unit.mjs` |
| /roles | ProtectedRoute | admin | `src/App.tsx` |
| /s | ProtectedRoute |  | `scripts/ai-context/cenarios.mjs` |
| /security | ProtectedRoute | admin | `src/App.tsx` |
| /segredo | ProtectedRoute |  | `src/components/auth/ProtectedRoute.mfaDefault.test.tsx` |
| /settings | ProtectedRoute |  | `scripts/ai-context/gerar.unit.mjs` |
| /settings | ProtectedRoute | manager | `src/App.tsx` |
| /settings/lalamove | ProtectedRoute | manager | `src/App.tsx` |
| /settings/maps | ProtectedRoute | manager | `src/App.tsx` |
| /settings/messaging | ProtectedRoute | admin | `src/App.tsx` |
| /settings/uapi | ProtectedRoute | manager | `src/App.tsx` |
| /sla | ProtectedRoute | viewer | `src/App.tsx` |
| /slo | ProtectedRoute | manager | `src/App.tsx` |
| /system-health | ProtectedRoute | manager | `src/App.tsx` |
| /telemetria | ProtectedRoute | admin | `src/App.tsx` |
| /webhooks | ProtectedRoute | manager | `scripts/ai-context/gerar.unit.mjs` |
| /webhooks | ProtectedRoute | manager | `src/App.tsx` |
| /x | Protected |  | `scripts/ui-audit/layout-guard.mjs` |
| /{t | ProtectedRoute | manager | `scripts/ai-context/cenarios.mjs` |

Guards usados: Protected, ProtectedRoute

Middleware matcher (Next.js): nenhum

## Grants / Revokes (agrupados por role e privilégio)

| Ação | Para/De | Privilégios | Objetos |
|---|---|---|---|
| grant | anon | all | `public`, `public` |
| grant | anon, authenticated, service_role | execute | `check_login_lockout_v2`, `record_failed_login_v2`, `check_login_lockout_v2`, `has_role` |
| grant | authenticated | all | `public`, `public` |
| grant | authenticated | execute | `is_aal2`, `log_mfa_session`, `get_cron_jobs_health`, `get_contract_v1_sunset_readiness`, `get_contract_v1_sunset_readiness`, `acknowledge_alert`, `mcp_introspect`, `can_run_db_diagnostics`, `get_http_cron_health`, `get_sla_metrics`, `upsert_runtime_error`, `web_vitals_resumo`, `listar_operadores_mensagem`, `driver_stats_manager`, `cache_view_count` … +8 |
| grant | authenticated | select | `drivers_safe_view`, `orders_safe_view`, `orders_operator_view`, `security_test_logs`, `contract_version_usage`, `contract_version_usage_monthly`, `alert_dedup`, `lalamove_order_replacements`, `lalamove_rate_limits`, `cache_refresh_log`, `job_queue_processing_log`, `job_queue`, `lalamove_quotations`, `lalamove_uapi_write_queue`, `web_vitals` … +6 |
| grant | authenticated | select, insert | `lalamove_rate_limits`, `lalamove_priority_fee_history`, `region_cache`, `tarefa_checklist`, `tarefa_comentarios`, `tarefa_anexos` |
| grant | authenticated | select, insert, update | `region_cache` |
| grant | authenticated | select, insert, update, delete | `report_presets`, `lalamove_stop_proofs`, `contacts`, `mcp_diagnostics_grants`, `webauthn_challenges`, `user_preferences` |
| grant | authenticated, anon, service_role | select | `driver_stats_cache`, `delivery_metrics_cache`, `hourly_metrics_cache`, `cache_status` |
| grant | authenticated, service_role | execute | `get_driver_stats`, `get_top_drivers`, `get_hourly_stats`, `get_risk_distribution`, `get_user_permissions`, `get_user_roles`, `has_permission`, `is_aal2`, `get_user_permissions`, `get_user_roles`, `has_role`, `has_permission`, `has_role`, `create_audit_log`, `refresh_cache_view` … +52 |
| grant | authenticated, service_role | select | `driver_stats_cache`, `delivery_hourly_stats_cache`, `risk_level_distribution_cache`, `cache_status` |
| grant | service_role | all | `security_test_logs`, `contract_version_usage`, `contract_version_usage_monthly`, `alert_dedup`, `report_presets`, `region_cache`, `lalamove_stop_proofs`, `lalamove_order_replacements`, `lalamove_rate_limits`, `lalamove_priority_fee_history`, `contacts`, `lalamove_rate_limits`, `mcp_diagnostics_grants`, `cache_refresh_log`, `job_queue_processing_log` … +8 |
| grant | service_role | execute | `process_job_queue`, `get_cron_jobs_status`, `monitor_queue_health`, `is_country_blocked`, `refresh_all_caches`, `cleanup_expired_tokens`, `cleanup_old_cron_logs`, `cleanup_old_login_attempts`, `run_daily_cleanup`, `run_daily_cleanup_with_logging`, `run_rls_security_audit`, `get_active_uapi_token`, `is_known_device`, `is_country_blocked`, `is_ip_blocked` … +122 |
| grant | service_role | select | `evento_fila_saude`, `driver_stats_cache`, `driver_stats_cache`, `vw_chaves_sem_dono`, `evento_fila_saude` |
| grant | service_role | select, insert, update, delete | `lalamove_uapi_write_queue`, `webauthn_challenges` |
| grant | service_role | usage | `evento_publicacao_falha_id_seq`, `evento_publicacao_falha_id_seq` |
| grant | service_role | usage, select | `lalamove_uapi_write_queue_id_seq`, `web_vitals_id_seq` |
| grant | service_role, authenticated | execute | `normalize_br_phone`, `is_phone_opted_out`, `end_order_tracking`, `messaging_month_cost_cents` |
| revoke | PUBLIC | all | `is_country_blocked`, `mcp_introspect`, `can_run_db_diagnostics`, `create_audit_log`, `refresh_geo_jobs`, `geo_budget_notify_if_needed`, `normalize_br_phone`, `is_phone_opted_out`, `end_order_tracking`, `notification_messages_scrub_bodies`, `record_messaging_usage`, `messaging_month_cost_cents`, `refresh_geo_jobs`, `lalamove_uapi_sessions`, `get_sla_metrics` … +17 |
| revoke | PUBLIC | execute | `is_aal2`, `log_mfa_session`, `get_contract_v1_sunset_readiness`, `rollup_contract_version_usage`, `rollup_contract_version_usage`, `clear_login_attempts`, `get_user_permissions`, `get_user_roles`, `has_role`, `has_permission`, `has_role`, `check_login_lockout_v2`, `record_failed_login_v2`, `refresh_cache_view`, `refresh_cache_view` … +1 |
| revoke | PUBLIC, anon | all | `get_user_permissions`, `get_user_roles`, `has_permission`, `is_aal2`, `get_cron_jobs_health`, `mcp_introspect`, `can_run_db_diagnostics`, `get_http_cron_health`, `aprovar_motorista_da_fila`, `rejeitar_motorista_da_fila`, `classificar_motorista_da_fila`, `marcar_cotacoes_vencidas`, `aprovar_motorista_da_fila`, `rejeitar_motorista_da_fila`, `classificar_motorista_da_fila` … +16 |
| revoke | PUBLIC, anon | execute | `refresh_cache_view`, `listar_operadores_mensagem`, `web_vitals_resumo` |
| revoke | PUBLIC, anon, authenticated | all | `cleanup_expired_tokens`, `cleanup_old_cron_logs`, `cleanup_old_login_attempts`, `run_daily_cleanup`, `run_daily_cleanup_with_logging`, `run_rls_security_audit`, `get_active_uapi_token`, `is_known_device`, `invalidate_old_tokens`, `sanitize_auth_log_metadata`, `set_token_expiration`, `trigger_bitrix24_sync`, `log_mfa_session`, `is_country_blocked`, `is_ip_blocked` … +41 |
| revoke | PUBLIC, anon, authenticated | execute | `process_job_queue`, `ensure_tracking_events_partition`, `provision_tracking_partitions`, `prune_tracking_events_partitions`, `cleanup_old_region_cache`, `check_login_lockout`, `record_failed_login`, `has_role`, `has_permission`, `is_aal2`, `get_user_roles`, `is_token_valid`, `use_reset_token`, `notify_lalamove_quota_low`, `notify_webhook_security_event` … +6 |
| revoke | PUBLIC, authenticated | execute | `geo_emit_event`, `check_login_lockout_v2` |
| revoke | anon | all | `mcp_introspect`, `can_run_db_diagnostics`, `user_preferences`, `resolve_alerts_por_titulo`, `enfileirar_sync_de_pedidos_ativos_antigos` |
| revoke | anon | all privileges | `public`, `public` |
| revoke | anon | execute | `get_contract_v1_sunset_readiness`, `rollup_contract_version_usage`, `rollup_contract_version_usage`, `get_cron_jobs_health`, `get_contract_v1_sunset_readiness`, `get_contract_v1_sunset_readiness`, `get_cron_jobs_health`, `get_active_uapi_token`, `get_user_permissions`, `get_user_roles`, `is_aal2`, `is_known_device`, `clear_login_attempts`, `clear_login_attempts`, `has_role` … +2 |
| revoke | anon | select | `drivers_safe_view`, `orders_safe_view`, `orders_operator_view`, `driver_stats_cache`, `delivery_metrics_cache`, `hourly_metrics_cache`, `cache_status` |
| revoke | anon, authenticated | all | `lalamove_uapi_statement_item`, `lalamove_uapi_sessions`, `evento_publicacao_falha_id_seq`, `devolver_bitrix24_sync_travado`, `pedir_desafio_de_passkey`, `limpar_desafios_de_passkey_vencidos`, `vw_chaves_sem_dono`, `evento_publicacao_falha_id_seq`, `acesso_usuario`, `tarefa_feriados`, `tarefa_motivos_cancelamento` |
| revoke | anon, authenticated | execute | `cleanup_old_login_attempts`, `cleanup_expired_tokens`, `cleanup_old_cron_logs`, `run_daily_cleanup`, `run_daily_cleanup_with_logging`, `run_rls_security_audit`, `test_rls_policies`, `provision_tracking_partitions`, `prune_tracking_events_partitions`, `ensure_tracking_events_partition`, `rollup_contract_version_usage`, `increment_contract_usage`, `update_updated_at_column`, `trigger_bitrix24_sync`, `invalidate_old_tokens` … +22 |
| revoke | anon, public | execute | `claim_alert_notification`, `get_pending_escalations`, `acknowledge_alert`, `claim_alert_notification` |
| revoke | authenticated | all | `drivers_safe_view`, `orders_safe_view`, `orders_operator_view`, `resolve_alerts_por_titulo`, `enfileirar_sync_de_pedidos_ativos_antigos` |
| revoke | authenticated | execute | `rollup_contract_version_usage`, `clear_login_attempts`, `clear_login_attempts` |
| revoke | authenticated | update, delete, truncate, references, trigger | `audit_log` |
| revoke | authenticated, anon | execute | `clear_login_attempts` |
| revoke | authenticated, anon | insert, update, delete, truncate | `rate_limit_logs` |
| revoke | authenticated, anon | update, delete, truncate, references, trigger | `region_cache` |
| revoke | authenticated, anon, public | execute | `claim_alert_notification`, `get_pending_escalations` |
| revoke | public | all | `increment_contract_usage` |
| revoke | public, anon | all | `current_aal2`, `admin_list_user_roles`, `admin_assign_user_role`, `admin_revoke_user_role`, `tarefas_meu_colaborador_id`, `tarefas_pode`, `tarefas_pode_mudar_prazo`, `tarefas_eh_dia_util`, `tarefas_prazo_horas_uteis`, `tarefas_horas_uteis_entre`, `tarefas_feriados_do_espelho`, `tarefas_dia_util`, `tarefas_proximo_dia_util`, `tarefas_ultimo_dia_util_ate`, `tarefas_andar_dias_uteis` … +9 |
| revoke | public, anon | execute | `geo_budget_status`, `geo_budget_status`, `is_phone_opted_out`, `messaging_month_cost_cents`, `refresh_cache_view` |
| revoke | public, anon, authenticated | all | `eventos_publicar`, `eventos_reservar_lote`, `eventos_finalizar`, `eventos_receber`, `eventos_reenfileirar`, `eventos_reprocessar_entrada`, `eventos_reenviar_janela`, `eventos_republicar_sem_destino`, `evento_fila_saude`, `chaves_mestras_aplicar`, `chaves_sem_dono`, `eventos_publicar`, `eventos_reservar_lote`, `eventos_finalizar`, `eventos_receber` … +37 |
| revoke | public, anon, authenticated | execute | `geo_audit_config`, `geo_evaluate_tracking`, `geo_usage_increment`, `geo_audit_config`, `geo_evaluate_tracking`, `geo_usage_increment`, `process_job_queue`, `refresh_geo_jobs`, `cleanup_processing_logs`, `notification_messages_scrub_bodies`, `geo_budget_notify_if_needed`, `create_audit_log`, `cache_view_count`, `end_order_tracking`, `record_messaging_usage` … +4 |

## Riscos de acesso detectados

| Tabela | Problema | Arquivos |
|---|---|---|
| `evento_destinos` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `geo_budget` | RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useGeoAdmin.ts` |
| `geo_cache` | RLS ligado sem nenhuma política → só service_role acessa |  |
| `geo_defaults` | RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useGeoAdmin.ts` |
| `geo_price_list` | RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useGeoAdmin.ts` |
| `geo_settings` | RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useGeoAdmin.ts`<br>`src/hooks/useMapProviderPolicy.ts` |
| `lalamove_uapi_sessions` | RLS ligado sem nenhuma política → só service_role acessa | `src/hooks/useUAPIImport.ts` |
| `lalamove_uapi_statement_item` | RLS ligado sem nenhuma política → só service_role acessa |  |

## Multi-tenancy

- Chave de tenant: **`empresa_id`** presente em 3 tabela(s): `ext_contatos`, `ext_transportadoras`, `ext_fornecedores`
- Cobertura: 2% das tabelas. Abaixo de 60% — isolamento provavelmente por usuário (auth.uid()) ou misto; não flagado por tabela.

## Soft delete (registros 'apagados' continuam na tabela — filtre!)

| Tabela | Coluna |
|---|---|
| `risk_rules` | `is_active` |
| `user_roles` | `is_active` |
| `ip_whitelist` | `is_active` |
| `lalamove_uapi_sessions` | `is_active` |
| `mcp_diagnostics_grants` | `is_active` |
| `lalamove_webhook_config` | `is_active` |
| `message_templates` | `is_active` |
| `ext_cargos` | `ativo` |
| `ext_departamentos` | `ativo` |
| `evento_destinos` | `ativo` |
| `acesso_usuario` | `ativo` |
| `tarefa_quadros` | `ativo` |
| `tarefa_colunas` | `ativo` |
| `tarefa_motivos_cancelamento` | `ativo` |
| `acesso_papeis` | `ativo` |
| `tarefa_modelos_aviso` | `ativo` |
| `tarefa_robos` | `ativo` |

## Auditoria (colunas de rastreio)

| Tabela | Colunas |
|---|---|
| `saved_filters` | `created_at`, `updated_at` |
| `drivers` | `created_at`, `updated_at` |
| `lalamove_status_history` | `created_at` |
| `driver_incidents` | `created_at` |
| `driver_approval_queue` | `created_at` |
| `alerts` | `created_at` |
| `alerts_sent` | `created_at` |
| `alert_configurations` | `created_at`, `updated_at` |
| `risk_rules` | `created_at`, `updated_at` |
| `bitrix24_sync` | `created_at`, `updated_at` |
| `bitrix24_activities` | `created_at` |
| `bitrix24_tokens` | `created_at`, `updated_at` |
| `bitrix24_stage_mappings` | `created_at` |
| `driver_evaluations` | `created_at` |
| `system_logs` | `created_at` |
| `audit_log` | `created_at` |
| `job_queue` | `created_at` |
| `geo_blocks` | `created_at`, `updated_at` |
| `permissions` | `created_at` |
| `role_permissions` | `created_at` |
| `rate_limit_logs` | `created_at` |
| `blocked_ips` | `created_at` |
| `ip_whitelist` | `created_at`, `updated_at` |
| `mfa_sessions` | `created_at` |
| `auth_logs` | `created_at` |
| `password_reset_tokens` | `created_at` |
| `email_verifications` | `created_at` |
| `user_devices` | `created_at` |
| `new_device_alerts` | `created_at` |
| `user_passkeys` | `created_at` |
| `webauthn_challenges` | `created_at` |
| `password_reset_requests` | `created_at` |
| `login_attempts` | `created_at` |
| `cron_job_logs` | `created_at` |
| `runtime_error_logs` | `created_at` |
| `lalamove_uapi_sessions` | `created_at`, `updated_at` |
| `query_telemetry` | `created_at` |
| `feature_flags` | `created_at`, `updated_at` |
| `security_test_logs` | `created_at` |
| `tracking_events` | `created_at` |
| `map_settings_overrides` | `created_at`, `updated_at` |
| `contract_version_usage` | `created_at` |
| `contract_version_usage_monthly` | `created_at`, `updated_at` |
| `report_presets` | `created_at`, `updated_at` |
| `region_cache` | `created_at`, `updated_at` |
| `lalamove_stop_proofs` | `created_at`, `updated_at` |
| `lalamove_order_replacements` | `created_at` |
| `lalamove_rate_limits` | `created_at` |
| `lalamove_priority_fee_history` | `created_at` |
| `contacts` | `created_at`, `updated_at` |
| `mcp_diagnostics_grants` | `created_at`, `updated_at` |
| `lalamove_webhook_config` | `created_at`, `updated_at` |
| `bitrix24_spa_sync` | `created_at`, `updated_at` |
| `geo_settings` | `updated_at`, `updated_by` |
| `geo_price_list` | `updated_at` |
| `geo_usage` | `updated_at` |
| `geo_budget` | `updated_at`, `updated_by` |
| `geo_cache` | `created_at` |
| `notification_optouts` | `created_at`, `created_by` |
| `notification_messages` | `created_at`, `updated_at` |
| `messaging_settings` | `updated_at`, `updated_by` |
| `message_templates` | `created_at`, `updated_at`, `updated_by` |
| `notification_routes` | `updated_at`, `updated_by` |
| `messaging_usage` | `updated_at` |
| `lalamove_uapi_snapshot` | `updated_at` |
| `lalamove_quotations` | `created_at`, `created_by`, `updated_at` |
| `lalamove_uapi_write_queue` | `created_at` |
| `user_preferences` | `created_at`, `updated_at` |
| `web_vitals` | `created_at` |
| `evento_destinos` | `criado_em` |
| `evento_publicacao_falha` | `criado_em` |
| `edge_secrets` | `updated_at` |
| `chave_mestra_registro` | `criado_em` |
| `chave_mestra_alvo` | `criado_em` |
| `acesso_usuario` | `atualizado_em` |
| `tarefa_feriados` | `atualizado_em` |
| `tarefa_quadros` | `criado_em` |
| `tarefa_motivos_cancelamento` | `criado_em` |
| `regras_tarefa` | `atualizado_em`, `criado_em` |
| `tarefas` | `created_at`, `updated_at` |
| `tarefa_comentarios` | `criado_em` |
| `tarefa_anexos` | `criado_em` |
| `tarefa_eventos` | `criado_em` |
| `acesso_papeis` | `atualizado_em` |
| `tarefa_times_dp` | `atualizado_em` |
| `tarefa_config` | `atualizado_em` |
| `tarefa_rodizio_posicao` | `atualizado_em` |
| `tarefa_carteira` | `atualizado_em` |
| `tarefa_modelos_aviso` | `criado_em` |
| `tarefa_robos` | `atualizado_em`, `criado_em` |
| `tarefa_robo_execucoes` | `criado_em` |
| `tarefa_robo_passos` | `criado_em` |

## Dados pessoais / sensíveis (LGPD — cuidado em logs, exports, prompts de IA)

| Tabela | Coluna |
|---|---|
| `drivers` | `phone` |
| `lalamove_stops` | `address` |
| `lalamove_stops` | `latitude` |
| `lalamove_stops` | `longitude` |
| `driver_locations` | `latitude` |
| `driver_locations` | `longitude` |
| `audit_log` | `ip_address` |
| `rate_limit_logs` | `ip_address` |
| `blocked_ips` | `ip_address` |
| `ip_whitelist` | `ip_address` |
| `mfa_sessions` | `ip_address` |
| `auth_logs` | `ip_address` |
| `password_reset_tokens` | `ip_address` |
| `email_verifications` | `email` |
| `user_devices` | `ip_address` |
| `new_device_alerts` | `ip_address` |
| `password_reset_requests` | `ip_address` |
| `login_attempts` | `email` |
| `login_attempts` | `ip_address` |
| `tracking_events` | `latitude` |
| `tracking_events` | `longitude` |
| `contacts` | `address` |
| `notification_optouts` | `phone` |
| `ext_empresas` | `cnpj` |
| `ext_contatos` | `email` |
| `ext_contatos` | `telefone` |
| `ext_contatos` | `whatsapp` |
| `ext_colaboradores` | `email` |
| `ext_colaboradores` | `telefone` |
| `ext_colaboradores` | `celular` |
| `acesso_usuario` | `email` |

## Colunas de dinheiro (tipo importa: numeric ✅ / float ❌)

| Tabela | Coluna | Tipo |
|---|---|---|
| `drivers` | `total_deliveries` | `INTEGER` |
| `driver_evaluations` | `total_deliveries` | `integer` |
| `notification_messages` | `cost_cents` | `int` |
| `messaging_usage` | `cost_cents` | `integer` |
| `lalamove_quotations` | `total_fee` | `numeric(12,` |
| `lalamove_quotations` | `price_breakdown` | `jsonb` |
| `tarefa_config` | `valor` | `jsonb` |
