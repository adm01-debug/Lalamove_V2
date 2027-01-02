# 07 · REGRAS DE NEGÓCIO

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `c40d035e94` · branch `main` · 2027-01-02 17:37 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## A. Regras escritas por humanos (`manual/` — prioridade máxima, nunca sobrescrito)

_Nenhum arquivo em `manual/`. Copie `manual/TEMPLATE-regras-de-negocio.md` para `manual/regras.md` e preencha._

## B. Quem pode ver/alterar o quê (RLS — conforme migrations do repo; schema real em `06`)

| Tabela | Política | Comando | Roles | Modo | USING | WITH CHECK |
|---|---|---|---|---|---|---|
| `saved_filters` | Users can view own filters | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `saved_filters` | Users can insert own filters | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `saved_filters` | Users can update own filters | UPDATE | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `saved_filters` | Users can delete own filters | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `system_logs` | system_logs_select | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `system_logs` | system_logs_insert | INSERT | public | permissive |  | `true` |
| `rate_limit_logs` | Admins can view rate limit logs | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `blocked_ips` | Admins can manage blocked IPs | ALL | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `blocked_ips` | Managers can view blocked IPs | SELECT | public | permissive | `public.has_role(auth.uid(), 'manager')` |  |
| `auth_logs` | Users can view own auth logs | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `auth_logs` | Admins can view all auth logs | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `password_reset_tokens` | Users can view own reset tokens | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `email_verifications` | Users can view own verifications | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `login_attempts` | Admins can delete login attempts | DELETE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `bitrix24_activities` | Managers can insert activities | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `bitrix24_activities` | Managers can update activities | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `bitrix24_activities` | Admins can delete activities | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `bitrix24_stage_mappings` | Managers can insert stage mappings | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `bitrix24_stage_mappings` | Managers can update stage mappings | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `bitrix24_stage_mappings` | Admins can delete stage mappings | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `bitrix24_sync` | Operators can insert sync data | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `bitrix24_sync` | Operators can update sync data | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `bitrix24_sync` | Managers can delete sync data | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `bitrix24_tokens` | Admins can insert tokens | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `bitrix24_tokens` | Admins can update tokens | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `bitrix24_tokens` | Admins can delete tokens | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `driver_evaluations` | Operators can insert evaluations | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `driver_evaluations` | Managers can update evaluations | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `driver_evaluations` | Admins can delete evaluations | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `driver_locations` | Operators can insert driver locations | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `driver_locations` | Operators can update driver locations | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `driver_locations` | Managers can delete driver locations | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `mfa_sessions` | Users can insert their MFA sessions | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `mfa_sessions` | Users can update their MFA sessions | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `mfa_sessions` | Users can delete their MFA sessions | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `new_device_alerts` | Users can insert their device alerts | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `new_device_alerts` | Users can update their device alerts | UPDATE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `new_device_alerts` | Users can delete their device alerts | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `risk_rules` | Managers can insert risk rules | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `risk_rules` | Managers can update risk rules | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `risk_rules` | Admins can delete risk rules | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `user_devices` | Users can insert their devices | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `user_devices` | Users can update their devices | UPDATE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `user_devices` | Users can delete their devices | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `webauthn_challenges` | Users can insert their challenges | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `webauthn_challenges` | Users can update their challenges | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `webauthn_challenges` | Users can delete their challenges | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `webhook_events` | Operators can insert events | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `webhook_events` | Managers can update events | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `webhook_events` | Admins can delete events | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `email_verifications` | Users can update their verifications | UPDATE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `email_verifications` | Admins can delete verifications | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `tracking_events_old` | Operators can insert tracking events | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `tracking_events_old` | Managers can update tracking events | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `tracking_events_old` | Admins can delete tracking events | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `password_reset_tokens` | Admins can delete reset tokens | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `webauthn_challenges` | Authenticated can create challenges | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `webauthn_challenges` | Authenticated can read own challenges | SELECT | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `login_attempts` | Admins can view login attempts | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `password_reset_tokens` | Users can select own reset tokens | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `bitrix24_activities` | Authorized roles can view activities | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `bitrix24_stage_mappings` | Authorized roles can view stage mappings | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `bitrix24_tokens` | Only admins can view tokens | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `driver_evaluations` | Authorized roles can view evaluations | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `risk_rules` | Authorized roles can view risk rules | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `tracking_events_old` | Authorized roles can view tracking events | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `cron_job_logs` | Admins can view cron logs | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `password_reset_tokens` | Authenticated can insert own reset tokens | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `driver_locations` | Admins managers can view all locations | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `driver_locations` | Operators can view active delivery locations only | SELECT | authenticated | permissive | `has_role(auth.uid(), 'operator'::app_role) AND EXISTS ( SELECT 1 FROM public.active_tracking at WHERE at.id = driver_locations.tracking_id AND at.tracking_status = 'ACTIVE' )` |  |
| `runtime_error_logs` | Admins managers can view error logs | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `runtime_error_logs` | Admins can update error logs | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `runtime_error_logs` | Admins can delete error logs | DELETE | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `login_attempts` | Admins can update login attempts | UPDATE | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` | `has_role(auth.uid(), 'admin'::app_role)` |
| `runtime_error_logs` | Authenticated can insert error logs | INSERT | authenticated | permissive |  | `auth.uid() IS NOT NULL` |
| `email_verifications` | Users can insert own verifications | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `login_attempts` | Admins can insert login attempts | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |
| `password_reset_requests` | Users can request own password reset | INSERT | authenticated | permissive |  | `user_email = (SELECT email FROM auth.users WHERE id = auth.uid())` |
| `user_passkeys` | Users can view own passkeys | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `mfa_sessions` | Users can manage own MFA sessions | ALL | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `user_devices` | Users can manage own devices | ALL | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `user_devices` | Users can view own devices | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `new_device_alerts` | Users can view own device alerts | SELECT | authenticated | permissive | `auth.uid() = user_id` |  |
| `drivers` | Viewers can view drivers | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `alerts` | Viewers can view alerts | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `driver_evaluations` | Viewers can view driver evaluations | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `driver_approval_queue` | Viewers can view approval queue | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `active_tracking` | Viewers can view tracking | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `lalamove_status_history` | Viewers can view status history | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `risk_rules` | Viewers can view risk rules | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `driver_incidents` | Viewers can view incidents | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `query_telemetry` | Admins can manage telemetry | ALL | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role)` | `has_role(auth.uid(), 'admin'::app_role)` |
| `query_telemetry` | Managers can view telemetry | SELECT | authenticated | permissive | `has_role(auth.uid(), 'manager'::app_role)` |  |
| `feature_flags` | Feature flags can only be managed by admins | ALL | public | permissive | `EXISTS ( SELECT 1 FROM public.user_roles ur WHERE ur.user_id = auth.uid() AND ur.role = 'admin' AND ur.is_active = true )` |  |
| `tracking_events` | Users can view tracking for their orders | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `tracking_events` | System can insert tracking events | INSERT | public | permissive |  | `auth.role() = 'authenticated'` |
| `mfa_sessions` | Usuários podem ver suas próprias sessões MFA | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `tracking_events` | Allow authenticated users to view tracking | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `map_settings_overrides` | Users can manage their own settings overrides | ALL | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `security_test_logs` | Admins can view security test logs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `tracking_events_default` | Allow authenticated users to view tracking | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `tracking_events_y2026m05` | Allow authenticated users to view tracking | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `tracking_events_y2026m06` | Allow authenticated users to view tracking | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `contract_version_usage` | admins read contract usage | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `contract_version_usage_monthly` | Admins can view monthly contract usage | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `bitrix24_sync` | Authorized roles can view sync data | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `user_passkeys` | Users can insert own passkeys | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `user_passkeys` | Users can update own passkeys | UPDATE | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `user_passkeys` | Users can delete own passkeys | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `feature_flags` | Feature flags are viewable by authenticated users | SELECT | authenticated | permissive | `true` |  |
| `alert_dedup` | Authorized roles can view alert dedup | SELECT | public | permissive | `has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')` |  |
| `report_presets` | Users can manage their own report presets | ALL | public | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `region_cache` | Authenticated users can read region cache | SELECT | authenticated | permissive | `true` |  |
| `region_cache` | Authenticated users can insert region cache | INSERT | authenticated | permissive |  | `length(btrim(coord_key)) BETWEEN 1 AND 100 AND length(btrim(region)) BETWEEN 1 AND 200` |
| `lalamove_stop_proofs` | Admins managers can view stop_proofs | SELECT | authenticated | permissive | `has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')` |  |
| `lalamove_stop_proofs` | Operators can view stop_proofs limited | SELECT | authenticated | permissive | `has_role(auth.uid(),'operator')` |  |
| `lalamove_stop_proofs` | Operators can insert stop_proofs | INSERT | authenticated | permissive |  | `has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager') OR has_role(auth.uid(),'operator')` |
| `lalamove_stop_proofs` | Managers can update stop_proofs | UPDATE | authenticated | permissive | `has_role(auth.uid(),'admin') OR has_role(auth.uid(),'manager')` |  |
| `lalamove_stop_proofs` | Admins can delete stop_proofs | DELETE | authenticated | permissive | `has_role(auth.uid(),'admin')` |  |
| `lalamove_order_replacements` | Admins managers can view order_replacements | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'manager'::app_role) OR public.has_role(auth.uid(), 'operator'::app_role)` |  |
| `lalamove_order_replacements` | Admins can delete order_replacements | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `lalamove_rate_limits` | Admins and managers can view rate limits | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `lalamove_rate_limits` | System roles can insert rate limits | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `lalamove_priority_fee_history` | Operational roles view priority fee history | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `lalamove_priority_fee_history` | Admin/manager insert priority fee history | INSERT | public | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `mcp_diagnostics_grants` | Admins manage diagnostics grants | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `query_telemetry` | System can insert telemetry | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR public.can_run_db_diagnostics(auth.uid())` |
| `lalamove_webhook_config` | Admins manage webhook config | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` | `public.has_role(auth.uid(), 'admin'::app_role)` |
| `bitrix24_spa_sync` | Admin manager view spa sync | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'manager'::app_role)` |  |
| `job_queue` | Service role full access | ALL | service_role | permissive | `true` | `true` |
| `job_queue` | Admins view jobs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `geo_usage` | geo_usage_read_manager | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_permission(auth.uid(), 'maps.usage.read')` |  |
| `notification_optouts` | service role escreve opt-outs | ALL | service_role | permissive | `true` | `true` |
| `notification_messages` | operator le ledger de mensagens | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `notification_messages` | service role escreve ledger de mensagens | ALL | service_role | permissive | `true` | `true` |
| `messaging_settings` | service role gerencia configuracao de mensageria | ALL | service_role | permissive | `true` | `true` |
| `message_templates` | equipe le templates | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `message_templates` | admin edita templates | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `message_templates` | service role gerencia templates | ALL | service_role | permissive | `true` | `true` |
| `notification_routes` | equipe le rotas de notificacao | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `notification_routes` | admin edita rotas de notificacao | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `notification_routes` | service role gerencia rotas de notificacao | ALL | service_role | permissive | `true` | `true` |
| `messaging_usage` | equipe le uso de mensageria | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `messaging_usage` | service role escreve uso de mensageria | ALL | service_role | permissive | `true` | `true` |
| `lalamove_uapi_snapshot` | service role escreve snapshot uapi | ALL | service_role | permissive | `true` | `true` |
| `audit_log` | audit_log_select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role)` |  |
| `job_queue` | Managers and admins view jobs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role)` |  |
| `ext_empresas` | Cadastros externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_contatos` | Contatos externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_transportadoras` | Transportadoras externas: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_fornecedores` | Fornecedores externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_colaboradores` | Colaboradores externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_cargos` | Cargos externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_departamentos` | Departamentos externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `lalamove_quotations` | lalamove_quotations_select | SELECT | authenticated | permissive | `created_by = (SELECT auth.uid()) OR public.has_role((SELECT auth.uid()), 'admin') OR public.has_role((SELECT auth.uid()), 'manager')` |  |
| `lalamove_uapi_write_queue` | Operational roles can view uapi write queue | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') OR public.has_role(auth.uid(), 'viewer')` |  |
| `ui_navigation_events` | Navegacao: leitura para admin | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `user_preferences` | user_preferences do proprio usuario | ALL | authenticated | permissive | `user_id = auth.uid()` | `user_id = auth.uid()` |
| `web_vitals` | Web vitals: leitura para gestao | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `lalamove_cotacao_ref` | lalamove_cotacao_ref_leitura_autenticada | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer')` |  |
| `cache_refresh_log` | Admins e managers leem cache refresh log | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role)` |  |
| `ip_whitelist` | Admins can manage IP whitelist | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` |
| `ip_whitelist` | Admins can delete whitelist | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` |  |
| `ip_whitelist` | Admins can insert whitelist | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` |
| `ip_whitelist` | Admins can update whitelist | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` |
| `geo_blocks` | Admins can manage geo blocks | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` |
| `geo_blocks` | Managers can view geo blocks | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'manager'::public.app_role) and public.current_aal2()` |  |
| `password_reset_requests` | Admins can update reset requests | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` |
| `ip_whitelist` | Admins can view IP whitelist | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` |  |
| `password_reset_requests` | Admins can view reset requests | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2()` |  |
| `pedido_telefones_digitados` | Telefones digitados: administrador e gerente leem | SELECT | authenticated | permissive | `(SELECT public.current_aal2()) AND (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role))` |  |
| `registros_arquivados` | service role le o arquivo | SELECT | service_role | permissive | `true` |  |
| `acesso_usuario` | acesso_usuario_ler_proprio | SELECT | authenticated | permissive | `user_id = auth.uid() or auth_user_id = auth.uid()` |  |
| `acesso_usuario` | acesso_usuario_ler_time | SELECT | authenticated | permissive | `time_id is not null and time_id = public.acesso_meu_time_id()` |  |
| `acesso_usuario` | acesso_usuario_atualizar_proprio | UPDATE | authenticated | permissive | `user_id = auth.uid() or auth_user_id = auth.uid()` | `user_id = auth.uid() or auth_user_id = auth.uid()` |
| `acesso_papeis` | acesso_papeis_ler_proprio | SELECT | authenticated | permissive | `colaborador_id = public.acesso_meu_colaborador_id()` |  |
| `acesso_delegacao` | acesso_delegacao_ler_minhas | SELECT | authenticated | permissive | `para_colaborador = public.acesso_meu_colaborador_id() or de_colaborador = public.acesso_meu_colaborador_id()` |  |
| `acesso_auditoria` | acesso_auditoria_sem_app | SELECT | authenticated | permissive | `false` |  |
| `tarefa_feriados` | tarefa_feriados_ler | SELECT | authenticated | permissive | `removido_em is null` |  |
| `tarefa_times_dp` | tarefa_times_dp_ler | SELECT | authenticated | permissive | `public.tarefas_meu_colaborador_id() is not null` |  |
| `tarefa_config` | tarefa_config_ler | SELECT | authenticated | permissive | `public.tarefas_meu_colaborador_id() is not null` |  |
| `tarefa_quadros` | tarefa_quadros_ler | SELECT | authenticated | permissive | `public.tarefas_pode_ver_quadro(id)` |  |
| `tarefa_colunas` | tarefa_colunas_ler | SELECT | authenticated | permissive | `public.tarefas_pode_ver_quadro(quadro_id)` |  |
| `tarefa_motivos_cancelamento` | tarefa_motivos_cancelamento_ler | SELECT | authenticated | permissive | `case when quadro_id is null then public.tarefas_meu_colaborador_id() is not null else public.tarefas_pode_ver_quadro(quadro_id) end` |  |
| `regras_tarefa` | regras_tarefa_ler | SELECT | authenticated | permissive | `public.tarefas_meu_colaborador_id() is not null` |  |
| `tarefas` | tarefas_ler | SELECT | authenticated | permissive | `public.tarefas_pode('ler', responsavel_id, criado_por_id, time_id)` |  |
| `tarefas` | tarefas_criar | INSERT | authenticated | permissive |  | `criado_por_id = public.tarefas_meu_colaborador_id() and regra_id is null and conclusao = 'manual' and (chave_idempotencia is null or starts_with(chave_idempotencia, 'tela:' \|\| criado_por_id::text \|\| ':'))` |
| `tarefas` | tarefas_editar | UPDATE | authenticated | permissive | `public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id)` | `public.tarefas_pode('editar', responsavel_id, criado_por_id, time_id)` |
| `tarefa_checklist` | tarefa_checklist_ler | SELECT | authenticated | permissive | `public.tarefas_pode_na_tarefa('ler', tarefa_id)` |  |
| `tarefa_checklist` | tarefa_checklist_criar | INSERT | authenticated | permissive |  | `public.tarefas_pode_na_tarefa('editar', tarefa_id)` |
| `tarefa_checklist` | tarefa_checklist_editar | UPDATE | authenticated | permissive | `public.tarefas_pode_na_tarefa('editar', tarefa_id)` | `public.tarefas_pode_na_tarefa('editar', tarefa_id) and (feito_por_id is null or feito_por_id = public.tarefas_meu_colaborador_id())` |
| `tarefa_comentarios` | tarefa_comentarios_ler | SELECT | authenticated | permissive | `public.tarefas_pode_na_tarefa('ler', tarefa_id)` |  |
| `tarefa_comentarios` | tarefa_comentarios_criar | INSERT | authenticated | permissive |  | `autor_tipo = 'pessoa' and robo_id is null and autor_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('comentar', tarefa_id)` |
| `tarefa_anexos` | tarefa_anexos_ler | SELECT | authenticated | permissive | `public.tarefas_pode_na_tarefa('ler', tarefa_id)` |  |
| `tarefa_anexos` | tarefa_anexos_criar | INSERT | authenticated | permissive |  | `enviado_por_id = public.tarefas_meu_colaborador_id() and public.tarefas_pode_na_tarefa('editar', tarefa_id)` |
| `tarefa_eventos` | tarefa_eventos_ler | SELECT | authenticated | permissive | `public.tarefas_pode_na_tarefa('ler', tarefa_id)` |  |
| `tarefa_modelos_aviso` | tarefa_modelos_aviso_ler | SELECT | authenticated | permissive | `public.tarefas_meu_colaborador_id() is not null` |  |
| `tarefa_robos` | tarefa_robos_ler | SELECT | authenticated | permissive | `quadro_id is not null and public.tarefas_pode_ver_quadro(quadro_id)` |  |
| `tarefa_robo_versoes` | tarefa_robo_versoes_ler | SELECT | authenticated | permissive | `exists (select 1 from public.tarefa_robos r where r.id = robo_id)` |  |
| `tarefa_robo_execucoes` | tarefa_robo_execucoes_ler | SELECT | authenticated | permissive | `exists (select 1 from public.tarefa_robos r where r.id = robo_id)` |  |
| `tarefa_robo_passos` | tarefa_robo_passos_ler | SELECT | authenticated | permissive | `exists (select 1 from public.tarefa_robo_execucoes e where e.id = execucao_id)` |  |
| `active_tracking` | Managers can insert tracking | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `active_tracking` | Managers can update tracking | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `active_tracking` | Admins can delete tracking | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `alerts` | Operators can insert alerts | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `alerts` | Operators can update alerts | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `alerts` | Managers can delete alerts | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `alerts_sent` | System can insert alerts sent | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `alerts_sent` | Managers can update alerts sent | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `alerts_sent` | Admins can delete alerts sent | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `driver_approval_queue` | Managers can insert approvals | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `driver_approval_queue` | Admins can delete approvals | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `driver_incidents` | Operators can insert incidents | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `driver_incidents` | Managers can update incidents | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `driver_incidents` | Admins can delete incidents | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `lalamove_status_history` | Operators can insert status history | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `lalamove_status_history` | Managers can update status history | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `lalamove_status_history` | Admins can delete status history | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `tracking_events` | Operators can insert tracking events | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `tracking_events` | Managers can update tracking events | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `tracking_events` | Admins can delete tracking events | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `active_tracking` | Authorized roles can view tracking | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `alerts_sent` | Authorized roles can view alerts sent | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `driver_incidents` | Authorized roles can view incidents | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `lalamove_status_history` | Authorized roles can view status history | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `tracking_events` | Authorized roles can view tracking events | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `role_permissions` | Authorized roles can view role_permissions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `drivers` | Service role full access drivers | ALL | service_role | permissive | `true` | `true` |
| `lalamove_orders` | Service role full access orders | ALL | service_role | permissive | `true` | `true` |
| `lalamove_stops` | Service role full access stops | ALL | service_role | permissive | `true` | `true` |
| `lalamove_status_history` | Service role full access status history | ALL | service_role | permissive | `true` | `true` |
| `driver_incidents` | Service role full access incidents | ALL | service_role | permissive | `true` | `true` |
| `driver_approval_queue` | Service role full access approvals | ALL | service_role | permissive | `true` | `true` |
| `active_tracking` | Service role full access tracking | ALL | service_role | permissive | `true` | `true` |
| `tracking_events` | Service role full access tracking events | ALL | service_role | permissive | `true` | `true` |
| `alerts` | Service role full access alerts | ALL | service_role | permissive | `true` | `true` |
| `alerts_sent` | Service role full access alerts sent | ALL | service_role | permissive | `true` | `true` |
| `user_roles` | MFA admins can insert roles | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') and public.current_aal2()` |
| `user_roles` | MFA admins can update roles | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') and public.current_aal2()` | `public.has_role(auth.uid(), 'admin') and public.current_aal2()` |
| `user_roles` | MFA admins can delete roles | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') and public.current_aal2()` |  |
| `role_permissions` | Admins can insert role permissions | INSERT | authenticated | permissive |  | `public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2()` |
| `role_permissions` | Admins can update role permissions | UPDATE | authenticated | permissive | `public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2()` | `public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2()` |
| `role_permissions` | Admins can delete role permissions | DELETE | authenticated | permissive | `public.has_role((SELECT auth.uid()), 'admin') AND public.current_aal2()` |  |
| `lalamove_orders` | ve_quem_tem_papel | SELECT | authenticated | permissive | `current_setting('teste.papel', true) = 'operador'` |  |
| `lalamove_orders` | Admins managers can view all orders | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager')` |  |
| `lalamove_orders` | Viewers can view orders | SELECT | authenticated | permissive | `has_role(auth.uid(), 'viewer')` |  |
| `lalamove_stops` | Admins managers can view all stops | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager') OR has_role(auth.uid(), 'operator') OR has_role(auth.uid(), 'viewer')` |  |
| `user_roles` | Users can view own roles | SELECT | authenticated | permissive | `auth.uid() = user_id OR has_role(auth.uid(), 'admin')` |  |
| `user_roles` | Service role full access user_roles | ALL | service_role | permissive | `true` | `true` |
| `contacts` | Users manage their own contacts | ALL | public | permissive | `auth.uid() = owner_id` | `auth.uid() = owner_id` |
| `notification_optouts` | admin gerencia opt-outs | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `drivers` | Admins managers can view all drivers | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `driver_approval_queue` | Managers can update approvals | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `driver_approval_queue` | Authorized roles can view approvals | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `permissions` | Admins can update permissions | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') AND public.current_aal2()` | `public.has_role(auth.uid(), 'admin') AND public.current_aal2()` |
| `permissions` | Admins can insert permissions | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') AND public.current_aal2()` |
| `permissions` | Admins can delete permissions | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') AND public.current_aal2()` |  |
| `permissions` | Authorized roles can view permissions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `messaging_settings` | admin edita configuracao de mensageria | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin') AND public.current_aal2()` | `public.has_role(auth.uid(), 'admin') AND public.current_aal2()` |
| `messaging_settings` | equipe le configuracao de mensageria | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `blocked_ips` | admin gerencia bloqueios | ALL | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `ip_whitelist` | admin gerencia liberados | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin') AND public.current_aal2()` |  |
| `login_attempts` | admin le tentativas | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `lalamove_orders` | Operators can insert orders | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `lalamove_orders` | Operators can update orders | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` | `(public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')) AND public.current_aal2()` |
| `lalamove_orders` | Operators can view orders | SELECT | authenticated | permissive | `true` |  |
| `drivers` | Managers can insert drivers | INSERT | authenticated | permissive |  | `(public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2()` |
| `drivers` | Managers can update drivers | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` | `(public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2()` |
| `drivers` | Operators can view drivers limited | SELECT | authenticated | permissive | `true` |  |
| `lalamove_stops` | Operators can insert stops | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `lalamove_stops` | Managers can update stops | UPDATE | authenticated | permissive | `(public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2()` |  |
| `lalamove_stops` | Admins can delete stops | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') AND public.current_aal2()` |  |
| `lalamove_stops` | Operators can view stops limited | SELECT | authenticated | permissive | `true` |  |
| `lalamove_uapi_snapshot` | equipe le snapshot uapi | SELECT | authenticated | permissive | `true` |  |
| `alert_configurations` | Managers can insert alert configs | INSERT | authenticated | permissive |  | `(public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2()` |
| `alert_configurations` | Admins managers can view alert configs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `alert_configurations` | Managers can update alert configs | UPDATE | authenticated | permissive | `(public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')) AND public.current_aal2()` |  |
| `alert_configurations` | Admins can delete alert configs | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `webhook_events` | Authorized roles can view webhook events | SELECT | authenticated | permissive | `true` |  |
| `order_geo_events` | order_geo_events_read | SELECT | authenticated | permissive | `true` |  |
| `alert_configurations` | Viewers can view alert configs | SELECT | authenticated | permissive | `true` |  |

## C. Restrições de dados (obrigatório / único / default / CHECK / FK / calculada)

| Tabela | Coluna | Regra |
|---|---|---|
| `saved_filters` | `id` | PK; default gen_random_uuid() |
| `saved_filters` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `saved_filters` | `entity_type` | obrigatório |
| `saved_filters` | `name` | obrigatório |
| `saved_filters` | `filters` | default '{}'::jsonb |
| `saved_filters` | `is_default` | default false |
| `saved_filters` | `created_at` | default NOW() |
| `saved_filters` | `updated_at` | default NOW() |
| `saved_filters` | `(tabela)` | CONSTRAINT unique_filter_name_per_user_entity UNIQUE (user_id, entity_type, name) |
| `drivers` | `id` | PK; default gen_random_uuid() |
| `drivers` | `created_at` | default now() |
| `drivers` | `updated_at` | default now() |
| `lalamove_orders` | `id` | PK |
| `lalamove_orders` | `status` | obrigatório |
| `lalamove_orders` | `updated_at` | default '2000-01-01' |
| `lalamove_stops` | `id` | PK; default gen_random_uuid() |
| `lalamove_stops` | `order_id` | obrigatório |
| `lalamove_stops` | `stop_index` | default 0 |
| `lalamove_stops` | `created_at` | default now() |
| `lalamove_status_history` | `id` | PK; default gen_random_uuid() |
| `lalamove_status_history` | `order_id` | obrigatório; FK → lalamove_orders.id |
| `lalamove_status_history` | `status` | obrigatório |
| `lalamove_status_history` | `metadata` | default '{}' |
| `driver_incidents` | `id` | PK |
| `driver_incidents` | `driver_id` | obrigatório |
| `driver_approval_queue` | `id` | PK |
| `driver_approval_queue` | `driver_id` | obrigatório; FK → drivers.id |
| `driver_approval_queue` | `status` | default 'PENDING' |
| `driver_approval_queue` | `risk_score` | default 5.0 |
| `active_tracking` | `id` | PK; default gen_random_uuid() |
| `active_tracking` | `order_id` | obrigatório; único; FK → lalamove_orders.id ON DELETE CASCADE |
| `active_tracking` | `driver_id` | obrigatório |
| `active_tracking` | `current_latitude` | obrigatório |
| `active_tracking` | `current_longitude` | obrigatório |
| `active_tracking` | `last_updated` | default now() |
| `active_tracking` | `tracking_status` | default 'ACTIVE' |
| `active_tracking` | `is_on_route` | default true |
| `active_tracking` | `next_stop_index` | default 0 |
| `active_tracking` | `near_stop_cycles` | default 0 |
| `active_tracking` | `off_route_cycles` | default 0 |
| `alerts` | `id` | PK; default gen_random_uuid() |
| `alerts` | `type` | obrigatório |
| `alerts` | `severity` | default 'INFO' |
| `alerts` | `title` | obrigatório |
| `alerts` | `message` | obrigatório |
| `alerts` | `order_id` | FK → lalamove_orders.id ON DELETE SET NULL |
| `alerts` | `metadata` | default '{}' |
| `alerts` | `created_at` | default now() |
| `alerts` | `is_read` | default false |
| `alerts_sent` | `id` | PK; default gen_random_uuid() |
| `alerts_sent` | `created_at` | default now() |
| `alerts_sent` | `retry_count` | default 0 |
| `alert_configurations` | `id` | PK; default gen_random_uuid() |
| `alert_configurations` | `alert_type` | obrigatório |
| `alert_configurations` | `channel` | obrigatório |
| `alert_configurations` | `is_enabled` | default true |
| `alert_configurations` | `(tabela)` | UNIQUE (alert_type, channel) |
| `webhook_events` | `id` | PK; default gen_random_uuid() |
| `risk_rules` | `id` | PK; default gen_random_uuid() |
| `risk_rules` | `name` | obrigatório |
| `risk_rules` | `condition` | obrigatório |
| `risk_rules` | `score_impact` | obrigatório |
| `risk_rules` | `is_active` | default TRUE |
| `risk_rules` | `created_at` | default NOW() |
| `risk_rules` | `updated_at` | default NOW() |
| `driver_locations` | `id` | PK |
| `driver_locations` | `tracking_id` | obrigatório; FK → active_tracking.id ON DELETE CASCADE |
| `driver_locations` | `latitude` | obrigatório |
| `driver_locations` | `longitude` | obrigatório |
| `driver_locations` | `is_moving` | default TRUE |
| `driver_locations` | `recorded_at` | default NOW() |
| `driver_locations` | `(tabela)` | constraint driver_locations_latitude_check CHECK (latitude >= -90 AND latitude <= 90), ADD CONSTRAINT driver_locations_longitude_check CHECK (longitude >= -180 AND longitude <= 180), ADD CONSTRAINT driver_locations_speed_check CHECK (speed_kmh IS NULL OR speed_kmh >= 0), ADD CONSTRAINT driver_locati … |
| `driver_evaluations` | `id` | PK; default gen_random_uuid() |
| `driver_evaluations` | `driver_id` | obrigatório; FK → drivers.id ON DELETE CASCADE |
| `driver_evaluations` | `order_id` | FK → lalamove_orders.id ON DELETE SET NULL |
| `driver_evaluations` | `triggered_by` | default 'SYSTEM' |
| `driver_evaluations` | `approved` | default false |
| `driver_evaluations` | `requires_manual` | default false |
| `driver_evaluations` | `auto_blocked` | default false |
| `driver_evaluations` | `risk_score` | default 0 |
| `driver_evaluations` | `risk_level` | default 'LOW' |
| `driver_evaluations` | `risk_factors` | default '[]'::jsonb |
| `driver_evaluations` | `risk_reasons` | default '{}'::text[] |
| `driver_evaluations` | `total_deliveries` | default 0 |
| `driver_evaluations` | `completed_deliveries` | default 0 |
| `driver_evaluations` | `failure_rate` | default 0 |
| `driver_evaluations` | `incident_count` | default 0 |
| `driver_evaluations` | `evaluated_at` | default now() |
| `driver_evaluations` | `created_at` | default now() |
| `driver_evaluations` | `(tabela)` | constraint driver_evaluations_risk_score_range CHECK (risk_score >= 0 AND risk_score <= 100), ADD CONSTRAINT driver_evaluations_failure_rate_range CHECK (failure_rate IS NULL OR (failure_rate >= 0 AND failure_rate <= 1)), ADD CONSTRAINT driver_evaluations_total_deliveries_non_negative CHECK (total_d … |
| `driver_evaluations` | `(tabela)` | constraint driver_evaluations_failure_rate_range CHECK (failure_rate IS NULL OR (failure_rate >= 0 AND failure_rate <= 100)) |
| `driver_evaluations` | `(tabela)` | constraint driver_evaluations_risk_level_valid CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')) NOT VALID |
| `system_logs` | `id` | PK; default gen_random_uuid() |
| `system_logs` | `level` | obrigatório; CHECK level IN ('debug', 'info', 'warn', 'error', 'critical') |
| `system_logs` | `source` | obrigatório |
| `system_logs` | `message` | obrigatório |
| `system_logs` | `user_id` | FK → users.id |
| `system_logs` | `created_at` | default now() |
| `audit_log` | `id` | PK; default gen_random_uuid() |
| `audit_log` | `user_id` | FK → users.id ON DELETE SET NULL |
| `audit_log` | `action` | obrigatório |
| `audit_log` | `resource_type` | obrigatório |
| `audit_log` | `resource_id` | obrigatório |
| `audit_log` | `created_at` | default now() |
| `audit_log` | `(tabela)` | constraint audit_log_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE SET NULL |
| `job_queue` | `id` | PK; default gen_random_uuid() |
| `job_queue` | `job_type` | obrigatório |
| `job_queue` | `payload` | default '{}' |
| `job_queue` | `priority` | default 0 |
| `job_queue` | `max_attempts` | default 3 |
| `job_queue` | `attempts` | default 0 |
| `job_queue` | `status` | default 'pending' |
| `job_queue` | `idempotency_key` | único |
| `job_queue` | `metadata` | default '{}' |
| `job_queue` | `created_at` | default now() |
| `job_queue_processing_log` | `id` | PK; default gen_random_uuid() |
| `job_queue_processing_log` | `run_at` | default NOW() |
| `job_queue_processing_log` | `processed` | obrigatório |
| `job_queue_processing_log` | `succeeded` | obrigatório |
| `job_queue_processing_log` | `failed` | obrigatório |
| `job_queue_processing_log` | `skipped` | obrigatório |
| `job_queue_processing_log` | `metadata` | default '{}'::jsonb |
| `geo_blocks` | `id` | PK; default gen_random_uuid() |
| `geo_blocks` | `country_code` | obrigatório |
| `geo_blocks` | `country_name` | obrigatório |
| `geo_blocks` | `is_blocked` | default true |
| `geo_blocks` | `block_type` | default 'blocklist' |
| `geo_blocks` | `blocked_by` | FK → users.id ON DELETE SET NULL |
| `geo_blocks` | `created_at` | default now() |
| `geo_blocks` | `updated_at` | default now() |
| `user_roles` | `id` | PK; default gen_random_uuid() |
| `user_roles` | `user_id` | obrigatório |
| `user_roles` | `role` | obrigatório |
| `user_roles` | `is_active` | default true |
| `permissions` | `id` | PK |
| `permissions` | `role` | obrigatório |
| `permissions` | `resource` | obrigatório |
| `permissions` | `action` | obrigatório |
| `permissions` | `allowed` | default false |
| `role_permissions` | `id` | PK; default gen_random_uuid() |
| `role_permissions` | `role` | obrigatório |
| `role_permissions` | `permission_id` | FK → permissions.id ON DELETE CASCADE |
| `role_permissions` | `(tabela)` | UNIQUE (role, permission_id) |
| `rate_limit_logs` | `id` | PK; default gen_random_uuid() |
| `rate_limit_logs` | `ip_address` | obrigatório |
| `rate_limit_logs` | `endpoint` | obrigatório |
| `rate_limit_logs` | `request_count` | default 1 |
| `rate_limit_logs` | `window_start` | default now() |
| `rate_limit_logs` | `blocked` | default false |
| `rate_limit_logs` | `created_at` | default now() |
| `rate_limit_logs` | `(tabela)` | constraint rate_limit_logs_request_count_non_negative CHECK (request_count IS NULL OR request_count >= 0) |
| `blocked_ips` | `id` | PK; default gen_random_uuid() |
| `blocked_ips` | `ip_address` | obrigatório; único |
| `blocked_ips` | `reason` | obrigatório |
| `blocked_ips` | `blocked_at` | default now() |
| `blocked_ips` | `is_permanent` | default false |
| `blocked_ips` | `attempts_count` | default 0 |
| `blocked_ips` | `metadata` | default '{}'::jsonb |
| `blocked_ips` | `created_at` | default now() |
| `ip_whitelist` | `id` | PK; default gen_random_uuid() |
| `ip_whitelist` | `ip_address` | obrigatório |
| `ip_whitelist` | `description` | obrigatório |
| `mfa_sessions` | `id` | PK; default gen_random_uuid() |
| `mfa_sessions` | `user_id` | obrigatório |
| `auth_logs` | `id` | PK; default gen_random_uuid() |
| `auth_logs` | `event_type` | obrigatório |
| `auth_logs` | `success` | default true |
| `auth_logs` | `metadata` | default '{}'::jsonb |
| `auth_logs` | `created_at` | default now() |
| `password_reset_tokens` | `id` | PK; default gen_random_uuid() |
| `password_reset_tokens` | `user_id` | obrigatório |
| `password_reset_tokens` | `token_hash` | obrigatório; único |
| `password_reset_tokens` | `expires_at` | obrigatório |
| `password_reset_tokens` | `created_at` | default now() |
| `email_verifications` | `id` | PK; default gen_random_uuid() |
| `email_verifications` | `user_id` | obrigatório |
| `email_verifications` | `email` | obrigatório |
| `email_verifications` | `token_hash` | obrigatório; único |
| `email_verifications` | `expires_at` | obrigatório |
| `email_verifications` | `created_at` | default now() |
| `user_devices` | `id` | PK; default gen_random_uuid() |
| `user_devices` | `user_id` | obrigatório |
| `new_device_alerts` | `id` | PK; default gen_random_uuid() |
| `new_device_alerts` | `user_id` | obrigatório |
| `new_device_alerts` | `device_id` | FK → user_devices.id ON DELETE CASCADE |
| `user_passkeys` | `id` | PK; default gen_random_uuid() |
| `user_passkeys` | `user_id` | obrigatório |
| `user_passkeys` | `credential_id` | obrigatório; único |
| `user_passkeys` | `public_key` | obrigatório |
| `user_passkeys` | `counter` | default 0 |
| `user_passkeys` | `backed_up` | default false |
| `user_passkeys` | `created_at` | default now() |
| `user_passkeys` | `(tabela)` | CONSTRAINT user_passkeys_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE |
| `webauthn_challenges` | `id` | PK; default gen_random_uuid() |
| `webauthn_challenges` | `user_id` | FK → users.id ON DELETE CASCADE |
| `webauthn_challenges` | `challenge` | obrigatório |
| `webauthn_challenges` | `type` | default 'authentication' |
| `webauthn_challenges` | `expires_at` | obrigatório |
| `webauthn_challenges` | `created_at` | default now() |
| `password_reset_requests` | `id` | PK; default gen_random_uuid() |
| `password_reset_requests` | `user_email` | obrigatório |
| `password_reset_requests` | `requested_at` | default now() |
| `password_reset_requests` | `status` | default 'pending'; CHECK status IN ('pending', 'approved', 'rejected') |
| `password_reset_requests` | `reviewed_by` | FK → users.id |
| `password_reset_requests` | `expires_at` | default (now() |
| `password_reset_requests` | `created_at` | default now() |
| `login_attempts` | `id` | PK; default gen_random_uuid() |
| `login_attempts` | `last_attempt_at` | default now() |
| `cron_job_logs` | `id` | PK; default gen_random_uuid() |
| `cron_job_logs` | `job_name` | obrigatório |
| `cron_job_logs` | `executed_at` | default now() |
| `cron_job_logs` | `success` | default FALSE |
| `cron_job_logs` | `created_at` | default now() |
| `runtime_error_logs` | `id` | PK; default gen_random_uuid() |
| `runtime_error_logs` | `error_id` | obrigatório |
| `runtime_error_logs` | `error_name` | obrigatório |
| `runtime_error_logs` | `error_message` | obrigatório |
| `runtime_error_logs` | `source` | default 'unknown' |
| `runtime_error_logs` | `severity` | default 'error' |
| `runtime_error_logs` | `occurrence_count` | default 1 |
| `runtime_error_logs` | `first_seen_at` | default now() |
| `runtime_error_logs` | `last_seen_at` | default now() |
| `runtime_error_logs` | `metadata` | default '{}'::jsonb |
| `runtime_error_logs` | `resolved` | default false |
| `runtime_error_logs` | `created_at` | default now() |
| `runtime_error_logs` | `(tabela)` | constraint runtime_error_logs_severity_valid CHECK (severity IN ('warning', 'error', 'critical')) NOT VALID |
| `lalamove_uapi_sessions` | `id` | PK; default gen_random_uuid() |
| `lalamove_uapi_sessions` | `access_token` | obrigatório |
| `lalamove_uapi_sessions` | `refresh_token` | obrigatório |
| `lalamove_uapi_sessions` | `ep_role` | default 1 |
| `lalamove_uapi_sessions` | `city_id` | default 21001 |
| `lalamove_uapi_sessions` | `token_obtained_at` | default now() |
| `lalamove_uapi_sessions` | `token_expires_at` | default (now() |
| `lalamove_uapi_sessions` | `refresh_method` | default 'manual' |
| `lalamove_uapi_sessions` | `is_active` | default true |
| `lalamove_uapi_sessions` | `created_at` | default now() |
| `lalamove_uapi_sessions` | `updated_at` | default now() |
| `query_telemetry` | `id` | PK; default gen_random_uuid() |
| `query_telemetry` | `operation` | default 'select' |
| `query_telemetry` | `duration_ms` | default 0 |
| `query_telemetry` | `severity` | default 'normal' |
| `query_telemetry` | `created_at` | default now() |
| `query_telemetry` | `(tabela)` | constraint query_telemetry_severity_valid CHECK (severity IN ('normal', 'slow', 'very_slow', 'error')) NOT VALID |
| `feature_flags` | `id` | PK; default gen_random_uuid() |
| `feature_flags` | `name` | obrigatório; único |
| `feature_flags` | `is_enabled` | default false |
| `feature_flags` | `rules` | default '{}'::jsonb |
| `feature_flags` | `created_at` | default now() |
| `feature_flags` | `updated_at` | default now() |
| `security_test_logs` | `id` | PK; default gen_random_uuid() |
| `security_test_logs` | `test_name` | obrigatório |
| `security_test_logs` | `table_name` | obrigatório |
| `security_test_logs` | `role_tested` | obrigatório |
| `security_test_logs` | `operation` | obrigatório |
| `security_test_logs` | `success` | obrigatório |
| `security_test_logs` | `created_at` | default now() |
| `tracking_events` | `id` | default gen_random_uuid() |
| `tracking_events` | `order_id` | FK → lalamove_orders.id ON DELETE CASCADE |
| `tracking_events` | `driver_id` | FK → drivers.id ON DELETE CASCADE |
| `tracking_events` | `latitude` | obrigatório |
| `tracking_events` | `longitude` | obrigatório |
| `tracking_events` | `created_at` | default now() |
| `tracking_events` | `(tabela)` | constraint tracking_events_latitude_check CHECK (latitude >= -90 AND latitude <= 90), ADD CONSTRAINT tracking_events_longitude_check CHECK (longitude >= -180 AND longitude <= 180), ADD CONSTRAINT tracking_events_speed_check CHECK (speed IS NULL OR speed >= 0), ADD CONSTRAINT tracking_events_heading_ … |
| `tracking_events` | `(tabela)` | constraint tracking_events_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.lalamove_orders(id) ON DELETE CASCADE |
| `tracking_events` | `(tabela)` | constraint tracking_events_driver_id_fkey FOREIGN KEY (driver_id) REFERENCES public.drivers(id) ON DELETE CASCADE |
| `map_settings_overrides` | `id` | PK; default gen_random_uuid() |
| `map_settings_overrides` | `user_id` | FK → users.id ON DELETE CASCADE |
| `map_settings_overrides` | `context_key` | obrigatório |
| `map_settings_overrides` | `created_at` | default now() |
| `map_settings_overrides` | `updated_at` | default now() |
| `map_settings_overrides` | `(tabela)` | UNIQUE(user_id, context_key) |
| `contract_version_usage` | `id` | PK; default gen_random_uuid() |
| `contract_version_usage` | `contract_name` | obrigatório |
| `contract_version_usage` | `contract_version` | obrigatório |
| `contract_version_usage` | `deprecated` | default false |
| `contract_version_usage` | `usage_date` | default current_date |
| `contract_version_usage` | `request_count` | default 0 |
| `contract_version_usage` | `last_seen_at` | default now() |
| `contract_version_usage` | `created_at` | default now() |
| `contract_version_usage` | `(tabela)` | CONSTRAINT contract_version_usage_unique UNIQUE (contract_name, contract_version, usage_date) |
| `contract_version_usage_monthly` | `id` | PK; default gen_random_uuid() |
| `contract_version_usage_monthly` | `contract_name` | obrigatório |
| `contract_version_usage_monthly` | `contract_version` | obrigatório |
| `contract_version_usage_monthly` | `deprecated` | default false |
| `contract_version_usage_monthly` | `usage_month` | obrigatório |
| `contract_version_usage_monthly` | `request_count` | default 0 |
| `contract_version_usage_monthly` | `created_at` | default now() |
| `contract_version_usage_monthly` | `updated_at` | default now() |
| `contract_version_usage_monthly` | `(tabela)` | CONSTRAINT contract_version_usage_monthly_unique UNIQUE (contract_name, contract_version, usage_month) |
| `alert_dedup` | `dedup_key` | PK |
| `alert_dedup` | `alert_type` | obrigatório |
| `alert_dedup` | `first_seen_at` | default now() |
| `alert_dedup` | `last_notified_at` | default now() |
| `alert_dedup` | `occurrence_count` | default 1 |
| `alert_dedup` | `suppressed_count` | default 0 |
| `report_presets` | `id` | PK; default gen_random_uuid() |
| `report_presets` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `report_presets` | `name` | obrigatório |
| `report_presets` | `filters` | default '{}'::jsonb |
| `report_presets` | `created_at` | default now() |
| … +491 linhas — lista completa em `context.json` | | |

## D. Automações no banco (triggers e funções — regras que rodam sozinhas)

| Trigger | Quando | Tabela | Executa | Condição |
|---|---|---|---|---|
| trigger_saved_filters_updated_at | BEFORE UPDATE | `saved_filters` | `update_saved_filters_updated_at` |  |
| trigger_single_default_filter | BEFORE INSERT OR UPDATE OF IS_DEFAULT | `saved_filters` | `ensure_single_default_filter` | `NEW.is_default = true` |
| update_drivers_updated_at | BEFORE UPDATE | `drivers` | `update_updated_at_column` |  |
| update_orders_updated_at | BEFORE UPDATE | `lalamove_orders` | `update_updated_at_column` |  |
| update_alert_config_updated_at | BEFORE UPDATE | `alert_configurations` | `update_updated_at_column` |  |
| update_risk_rules_updated_at | BEFORE UPDATE | `risk_rules` | `update_updated_at_column` |  |
| update_bitrix24_sync_updated_at | BEFORE UPDATE | `bitrix24_sync` | `update_updated_at_column` |  |
| update_bitrix24_tokens_updated_at | BEFORE UPDATE | `bitrix24_tokens` | `update_updated_at_column` |  |
| audit_drivers_trigger | AFTER UPDATE | `drivers` | `audit_driver_changes` |  |
| update_user_roles_updated_at | BEFORE UPDATE | `user_roles` | `update_updated_at_column` |  |
| update_ip_whitelist_updated_at | BEFORE UPDATE | `ip_whitelist` | `update_updated_at_column` |  |
| trg_set_token_expiration | BEFORE INSERT | `password_reset_tokens` | `set_token_expiration` |  |
| trg_invalidate_old_tokens | AFTER INSERT | `password_reset_tokens` | `invalidate_old_tokens` |  |
| sanitize_auth_log_metadata_trigger | BEFORE INSERT | `auth_logs` | `sanitize_auth_log_metadata` |  |
| update_feature_flags_updated_at | BEFORE UPDATE | `feature_flags` | `update_updated_at_column` |  |
| update_map_settings_overrides_updated_at | BEFORE UPDATE | `map_settings_overrides` | `update_updated_at_column` |  |
| update_contract_version_usage_monthly_updated_at | BEFORE UPDATE | `contract_version_usage_monthly` | `update_updated_at_column` |  |
| update_report_presets_updated_at | BEFORE UPDATE | `report_presets` | `update_updated_at_column` |  |
| update_region_cache_updated_at | BEFORE UPDATE | `region_cache` | `update_updated_at_column` |  |
| trg_stop_proofs_updated_at | BEFORE UPDATE | `lalamove_stop_proofs` | `update_updated_at_column` |  |
| trg_notify_lalamove_quota_low | AFTER INSERT | `lalamove_rate_limits` | `notify_lalamove_quota_low` |  |
| trg_contacts_updated_at | BEFORE UPDATE | `contacts` | `update_updated_at_column` |  |
| trg_notify_webhook_security_event | AFTER INSERT | `webhook_events` | `notify_webhook_security_event` |  |
| trg_mcp_diagnostics_grants_updated_at | BEFORE UPDATE | `mcp_diagnostics_grants` | `update_updated_at_column` |  |
| trigger_update_job_queue_updated_at | BEFORE UPDATE | `job_queue` | `update_job_queue_updated_at` |  |
| update_geo_settings_updated_at | BEFORE UPDATE | `geo_settings` | `update_updated_at_column` |  |
| update_geo_budget_updated_at | BEFORE UPDATE | `geo_budget` | `update_updated_at_column` |  |
| update_geo_defaults_updated_at | BEFORE UPDATE | `geo_defaults` | `update_updated_at_column` |  |
| trg_geo_settings_audit | AFTER INSERT OR UPDATE OR DELETE | `geo_settings` | `geo_audit_config` |  |
| trg_geo_budget_audit | AFTER INSERT OR UPDATE OR DELETE | `geo_budget` | `geo_audit_config` |  |
| trg_geo_defaults_audit | AFTER UPDATE | `geo_defaults` | `geo_audit_config` |  |
| trg_close_tracking_on_order_end | AFTER INSERT OR UPDATE OF STATUS | `lalamove_orders` | `trg_close_tracking_on_order_end` |  |
| notification_messages_touch_trg | BEFORE UPDATE | `notification_messages` | `notification_messages_touch` |  |
| trg_user_preferences_updated_at | BEFORE UPDATE | `user_preferences` | `touch_user_preferences_updated_at` |  |
| update_geo_price_list_updated_at | BEFORE UPDATE | `geo_price_list` | `update_updated_at_column` |  |
| update_geo_usage_updated_at | BEFORE UPDATE | `geo_usage` | `update_updated_at_column` |  |
| update_lalamove_uapi_sessions_updated_at | BEFORE UPDATE | `lalamove_uapi_sessions` | `update_updated_at_column` |  |
| update_lalamove_uapi_snapshot_updated_at | BEFORE UPDATE | `lalamove_uapi_snapshot` | `update_updated_at_column` |  |
| update_lalamove_webhook_config_updated_at | BEFORE UPDATE | `lalamove_webhook_config` | `update_updated_at_column` |  |
| update_message_templates_updated_at | BEFORE UPDATE | `message_templates` | `update_updated_at_column` |  |
| update_messaging_settings_updated_at | BEFORE UPDATE | `messaging_settings` | `update_updated_at_column` |  |
| update_messaging_usage_updated_at | BEFORE UPDATE | `messaging_usage` | `update_updated_at_column` |  |
| update_notification_routes_updated_at | BEFORE UPDATE | `notification_routes` | `update_updated_at_column` |  |
| trg_guard_order_status_transition | BEFORE UPDATE OF STATUS | `lalamove_orders` | `guard_lalamove_order_status_transition` |  |
| update_geo_blocks_updated_at | BEFORE UPDATE | `geo_blocks` | `update_updated_at_column` |  |
| trg_prazo_do_pedido_bi | BEFORE INSERT | `lalamove_orders` | `prazo_do_pedido_antes_de_gravar` |  |
| trg_prazo_do_pedido_bu | BEFORE UPDATE | `lalamove_orders` | `prazo_do_pedido_antes_de_gravar` |  |
| trg_auditar_decisao_da_fila | AFTER UPDATE OF STATUS | `driver_approval_queue` | `auditar_decisao_da_fila` |  |
| so_acrescenta_truncate | BEFORE TRUNCATE | `pedido_telefones_digitados` | `pedido_telefones_digitados_so_acrescenta` |  |
| tarefas_antes_de_gravar | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_antes_de_gravar` |  |
| tarefas_registrar_evento | AFTER INSERT OR UPDATE | `tarefas` | `tarefas_registrar_evento` |  |
| tarefas_conferir_checklist | BEFORE UPDATE | `tarefas` | `tarefas_conferir_checklist` |  |
| tarefas_conferir_fechamento | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_conferir_fechamento` |  |
| tarefas_conferir_coluna | BEFORE INSERT OR UPDATE | `tarefas` | `tarefas_conferir_coluna` |  |
| tarefas_robo_antes_de_gravar | BEFORE INSERT OR UPDATE | `tarefa_robos` | `tarefas_robo_antes_de_gravar` |  |
| tarefas_robo_guardar_versao | AFTER INSERT OR UPDATE | `tarefa_robos` | `tarefas_robo_guardar_versao` |  |
| tarefas_robos_disparar | AFTER INSERT OR UPDATE | `tarefas` | `tarefas_robos_disparar` |  |
| tarefas_robos_disparar_comentario | AFTER INSERT | `tarefa_comentarios` | `tarefas_robos_disparar_comentario` |  |
| trg_evento_inbox_processar | AFTER INSERT | `evento_inbox` | `evento_inbox_ao_receber` |  |
| so_acrescenta | BEFORE UPDATE OR DELETE | `pedido_telefones_digitados` | `pedido_telefones_digitados_so_acrescenta` |  |
| trg_job_queue_webhook_status | AFTER UPDATE OF STATUS | `job_queue` | `entregar_webhook_status_job` | `NEW.status IN ('COMPLETED', 'FAILED') AND OLD.status IS DISTINCT FROM NEW.status` |
| trg_job_queue_alerta_status | AFTER UPDATE OF STATUS | `job_queue` | `registrar_alerta_status_job` | `NEW.status = 'FAILED' AND OLD.status IS DISTINCT FROM NEW.status` |

Erros lançados por funções SQL (`RAISE EXCEPTION` = regra de negócio no banco):

| Função | Mensagem | Origem |
|---|---|---|
| `get_cron_jobs_health` | Acesso negado: requer papel de administrador | `supabase/migrations/20260711194632_e6def1eb-1b3c-487f-978f-b0774a8201af.sql` |
| `get_contract_v1_sunset_readiness` | Acesso negado: requer papel de administrador | `supabase/migrations/20260712194831_1bd67c8e-482f-4a15-abfc-6f3986b33611.sql` |
| `acknowledge_alert` | Acesso negado | `supabase/migrations/20260712221144_f9eda2dc-4805-4cce-b99b-e3d2826ca6cb.sql` |
| `mcp_introspect` | Acesso negado: requer papel admin ou concessão de diagnóstico | `supabase/migrations/20260813125422_795480be_mcp_helpers_2.sql` |
| `mcp_introspect` | Schema não permitido: % | `supabase/migrations/20260813125422_795480be_mcp_helpers_2.sql` |
| `mcp_introspect` | Parâmetro "table" obrigatório | `supabase/migrations/20260813125422_795480be_mcp_helpers_2.sql` |
| `mcp_introspect` | Parâmetro "table" obrigatório | `supabase/migrations/20260813125422_795480be_mcp_helpers_2.sql` |
| `mcp_introspect` | Parâmetros "table" e "column" obrigatórios | `supabase/migrations/20260813125422_795480be_mcp_helpers_2.sql` |
| `mcp_introspect` | Operação não permitida: % | `supabase/migrations/20260813125422_795480be_mcp_helpers_2.sql` |
| `invoke_edge` | invoke_edge: nome de funcao invalido: % | `supabase/migrations/20261128150000_cron_invoke_edge_vault.sql` |
| `get_cron_jobs_status` | get_cron_jobs_status: acesso restrito a administradores | `supabase/migrations/20261128150000_cron_invoke_edge_vault.sql` |
| `refresh_cache_view` | Acesso negado: refresh de cache requer papel manager ou admin | `supabase/migrations/20261128210000_refresh_cache_view_guarda_papel.sql` |
| `get_http_cron_health` | Acesso negado: requer papel de administrador | `supabase/migrations/20261204130000_http_cron_health.sql` |
| `get_http_cron_health` | Janela invalida: use um intervalo positivo | `supabase/migrations/20261204130000_http_cron_health.sql` |
| `get_http_cron_health` | Janela maxima de 6 horas: o pg_net purga net._http_response antes disso | `supabase/migrations/20261204130000_http_cron_health.sql` |
| `registrar_eventos_navegacao` | sem sessao para registrar navegacao | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `registrar_eventos_navegacao` | payload de navegacao deve ser uma lista | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `registrar_eventos_navegacao` | no maximo 50 eventos por chamada | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `navegacao_wizard_funil` | sem permissao para ler o funil do wizard | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `navegacao_heatmap_cliques` | sem permissao para ler o heatmap de cliques | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `navegacao_experimentos` | sem permissao para ler os experimentos de navegacao | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `navegacao_profundidade_largura` | sem permissao para ler a profundidade da navegacao | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `navegacao_rotas_sem_visita` | sem permissao para ler as rotas sem visita | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `navegacao_tarefas_resumo` | sem permissao para ler as tarefas de navegacao | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `upsert_runtime_error` | upsert_runtime_error: sem sessao | `supabase/migrations/20261219091000_runtime_error_upsert_rpc.sql` |
| `web_vitals_resumo` | sem permissao para ler as web vitals | `supabase/migrations/20261219093000_web_vitals.sql` |
| `navegacao_visao_geral` | sem permissao para ler a navegacao | `supabase/migrations/20261219121010_navegacao_alerta_regressao.sql` |
| `lgpd_esquecer_telefone` | telefone invalido: informe DDD + numero | `supabase/migrations/20261222091000_lgpd_esquecer_telefone.sql` |
| `lalamove_api_gravar_cotacao_ref` | p_quotation_id obrigatorio | `supabase/migrations/20261222121500_lalamove_cotacao_ref.sql` |
| `guard_lalamove_order_archive` | E167: so admin ou gerencia arquiva pedido | `supabase/migrations/20261230140000_pedido_arquiva_em_vez_de_apagar.sql` |
| `guard_lalamove_order_archive` | E167: so admin ou gerencia arquiva ou desarquiva pedido | `supabase/migrations/20261230140000_pedido_arquiva_em_vez_de_apagar.sql` |
| `guard_lalamove_order_archive` | E167: autor, data e motivo do arquivamento nao mudam depois de arquivado; so arquivar e desarquivar | `supabase/migrations/20261230140000_pedido_arquiva_em_vez_de_apagar.sql` |
| `guard_lalamove_order_archive` | E167: arquivar pedido exige motivo | `supabase/migrations/20261230140000_pedido_arquiva_em_vez_de_apagar.sql` |
| `guard_lalamove_order_status_transition` | pedido % ja esta em estado final (%): transicao para % bloqueada | `supabase/migrations/20261231190000_recupera_migrations_orfas.sql` |
| `guard_lalamove_order_status_transition` | pedido %: transicao regressiva bloqueada (% -> %) | `supabase/migrations/20261231190000_recupera_migrations_orfas.sql` |
| `exigir_papel_de_aprovacao` | aprovacao exige usuario autenticado | `supabase/migrations/20270104000000_aprovacao_motorista_exige_papel.sql` |
| `exigir_papel_de_aprovacao` | aprovacao de motorista exige papel admin ou manager | `supabase/migrations/20270104000000_aprovacao_motorista_exige_papel.sql` |
| `admin_list_user_roles` | gestao de papeis exige admin com MFA validada (aal2) | `supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql` |
| `admin_revoke_user_role` | gestao de papeis exige admin com MFA validada (aal2) | `supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql` |
| `admin_revoke_user_role` | papel % nao encontrado para o usuario | `supabase/migrations/20270104000200_recupera_rpcs_aplicadas_sem_migration.sql` |
| `pedir_desafio_de_passkey` | challenge invalido | `supabase/migrations/20270109110000_limite_de_desafio_de_passkey.sql` |
| `admin_assign_user_role` | gestao de papeis exige admin com MFA validada (aal2) | `supabase/migrations/20270109150000_auditoria_de_acoes_administrativas.sql` |
| `admin_assign_user_role` | usuario nao encontrado: informe uuid ou e-mail cadastrado | `supabase/migrations/20270109150000_auditoria_de_acoes_administrativas.sql` |
| `promo_corrida_do_loggi_receber` | corrida_sem_id: corrida.solicitada sem loggi_corrida_id | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_receber` | corrida_tipo_invalido: % | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_receber` | corrida_sem_paradas: corrida % precisa de coleta e entrega | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_receber` | corrida_valor_ilegivel: corrida % recebeu valor_maximo % | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_receber` | corrida_valor_invalido: corrida % recebeu valor_maximo % | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_receber` | corrida_duplicada: % | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_vincular` | vinculo_incompleto | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_vincular` | corrida_ja_vinculada: pedido % ja atende outra corrida | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_vincular` | corrida_ja_vinculada: corrida % ja tem o pedido % | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_vincular` | corrida_ja_vinculada: corrida % ja tem o pedido % | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `promo_corrida_do_loggi_vincular` | corrida_ja_vinculada: corrida % ja tem o pedido % | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `arquivar_registro` | E167: arquivar exige usuario identificado | `supabase/migrations/20270110170000_nada_de_dado_de_pessoa_se_apaga.sql` |
| `arquivar_registro` | E167: sem permissao para arquivar | `supabase/migrations/20270110170000_nada_de_dado_de_pessoa_se_apaga.sql` |
| `arquivar_registro` | E167: tabela sem arquivamento | `supabase/migrations/20270110170000_nada_de_dado_de_pessoa_se_apaga.sql` |
| `acesso_pode` | acesso_pode_sem_entidade_ou_acao | `supabase/promo-tarefas/promo_acessos_modelo.sql` |
| `acesso_pode` | acesso_pode_escopo_invalido: % | `supabase/promo-tarefas/promo_acessos_modelo.sql` |
| `acesso_auditar` | auditoria_sem_entidade_ou_acao | `supabase/promo-tarefas/promo_acessos_modelo.sql` |
| `eventos_publicar` | chave_negocio_obrigatoria: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_publicar` | versao_invalida: % v% | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_reenviar_janela` | janela_invalida | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_republicar_sem_destino` | limite_invalido | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | nome_obrigatorio | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | url_invalida: % (https ou localhost/127.0.0.1) | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | tipos_obrigatorios | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | tipo_invalido: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | segredo_env_invalido: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_salvar` | max_tentativas_invalido: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_ativar` | parametro_invalido | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_destino_ativar` | destino_inexistente: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_rota_testar` | origem_obrigatoria | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `eventos_rota_testar` | destino_inexistente: % | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `tarefas_prazo_horas_uteis` | prazo_horas_uteis_longe_demais: % horas | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_horas_uteis_entre` | horas_uteis_entre_longe_demais: % a % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_proximo_dia_util` | sem_dia_util_em_10_anos: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_ultimo_dia_util_ate` | sem_dia_util_em_10_anos: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_andar_dias_uteis` | dias_uteis_fora_da_faixa: % (sentido %) | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_andar_dias_uteis` | sem_dia_util_em_30_anos: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_dias_uteis_entre` | dias_uteis_entre_longe_demais: % a % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_somar_horas_uteis` | horas_uteis_fora_da_faixa: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_somar_horas_uteis` | janela_invalida: % a % (%) | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_somar_horas_uteis` | horas_uteis_longe_demais: % horas | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_ajustar_para_janela` | janela_invalida: % a % (%) | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_antes_de_gravar` | tarefa % só conclui pelo evento % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_antes_de_gravar` | prazo da tarefa % so muda por quem criou ou pelo chefe do responsavel | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_checklist` | tarefa % tem item obrigatório pendente no checklist | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_fechamento` | tarefa % só cancela com motivo | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_fechamento` | motivo "%" não está na lista do quadro | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_fechamento` | tarefa % só conclui com o resultado escrito | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_coluna` | coluna % nao pertence ao quadro % ou tem status diferente de % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_coluna` | coluna % (%) cheia: % de % cartoes | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_conferir_coluna` | responsavel % ja tem % de % cartoes em andamento no quadro % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_varrer_atrasos` | varrer_atrasos_sem_data | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_colaborador` | colaborador_sem_id | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_ferias` | ferias_sem_id_ou_colaborador | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_ferias` | ferias_sem_periodo | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_acesso` | acesso_sem_colaborador_sistema_ou_perfil | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_aplicar_carteira` | carteira_sem_empresa | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_avaliar_folha` | operador de condição desconhecido: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_processar_evento` | evento sem evento_id ou tipo | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_processar_evento` | calendario_feriado_sem_data | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_processar_evento` | calendario_feriado_alterado_sem_id | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_processar_evento` | tarefa_solicitada_incompleta | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_cronometro` | sem permissão na tarefa % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_cronometro` | tarefa % está fechada | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_cronometro` | minutos fora de 1..1440 | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_cronometro` | ação % desconhecida | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_antes_de_gravar` | coluna % não é do quadro % do robô | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | coluna % não existe ou está desligada | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | modelo de aviso % não aprovado | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | kit de eventos ausente: aviso não sai | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | kit de eventos ausente: pedido a % não sai | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_robo_acao` | ação de robô desconhecida: % | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `tarefas_regras_semear` | sistema_sem_regra_na_semente: % | `supabase/promo-tarefas/promo_tarefas_regras_semente.sql` |
| `tarefas_regras_ligar` | chaves_obrigatorias | `supabase/promo-tarefas/promo_tarefas_regras_semente.sql` |
| `assert_true` | FALHOU: % | `supabase/tests/02_scenarios.sql` |
| `conferir_agregados` | % divergiu do fixture: % | `supabase/tests/agregados_de_entrega.test.sql` |
| `unschedule` | could not find valid entry for job ''%'' | `supabase/tests/corrida_loggi.setup.sql` |
| `pedido_telefones_digitados_so_acrescenta` | telefone_digitado_nao_se_apaga | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `aprovar_motorista_da_fila` | aprovacao exige usuario autenticado | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `aprovar_motorista_da_fila` | aprovacao de motorista exige papel admin ou manager | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `aprovar_motorista_da_fila` | motorista nao esta mais aguardando aprovacao | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `rejeitar_motorista_da_fila` | rejeicao exige usuario autenticado | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `rejeitar_motorista_da_fila` | rejeicao de motorista exige papel admin ou manager | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `rejeitar_motorista_da_fila` | motorista nao esta mais aguardando aprovacao | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `classificar_motorista_da_fila` | classificacao exige usuario autenticado | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `classificar_motorista_da_fila` | classificacao de motorista exige papel admin ou manager | `supabase/tests/papel_e_segundo_fator.setup.sql` |
| `classificar_motorista_da_fila` | motorista nao esta mais aguardando aprovacao | `supabase/tests/papel_e_segundo_fator.setup.sql` |

## E. Estados, máquinas de estado e transições

### E.1 Colunas de status no banco

| Tabela | Coluna | Valores permitidos (enum/CHECK) | Default |
|---|---|---|---|
| `drivers` | `status` | **livre (sem enum/CHECK)** |  |
| `lalamove_orders` | `status` | `PENDING`, `ASSIGNING_DRIVER`, `ON_GOING`, `PICKED_UP`, `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED` |  |
| `lalamove_orders` | `lalamove_status` | **livre (sem enum/CHECK)** |  |
| `lalamove_stops` | `pod_status` | **livre (sem enum/CHECK)** |  |
| `lalamove_status_history` | `status` | **livre (sem enum/CHECK)** |  |
| `lalamove_status_history` | `old_status` | **livre (sem enum/CHECK)** |  |
| `driver_approval_queue` | `status` | `PENDING`, `APPROVED`, `REJECTED` | `PENDING` |
| `active_tracking` | `tracking_status` | **livre (sem enum/CHECK)** | `ACTIVE` |
| `alerts_sent` | `status` | **livre (sem enum/CHECK)** |  |
| `job_queue` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `password_reset_requests` | `status` | `approved`, `pending`, `rejected` | `pending` |
| `lalamove_stop_proofs` | `pod_status` | `NOT_REQUIRED`, `delivered`, `failed`, `pending` |  |
| `lalamove_stop_proofs` | `pop_status` | `NOT_REQUIRED`, `failed`, `pending`, `picked_up` |  |
| `lalamove_stop_proofs` | `delivery_code_status` | **livre (sem enum/CHECK)** |  |
| `lalamove_rate_limits` | `status` | **livre (sem enum/CHECK)** |  |
| `cache_refresh_log` | `status` | `failed`, `running`, `success` | `running` |
| `notification_messages` | `status` | **livre (sem enum/CHECK)** |  |
| `ext_empresas` | `status` | **livre (sem enum/CHECK)** |  |
| `ext_colaboradores` | `status` | **livre (sem enum/CHECK)** |  |
| `lalamove_quotations` | `status` | `CONSUMED`, `EXPIRED`, `QUOTED` | `QUOTED` |
| `lalamove_uapi_write_queue` | `status` | `falhou`, `feito`, `pendente`, `processando` | `pendente` |
| `outbox_entregas` | `status` | `entregue`, `enviando`, `erro`, `morto`, `pendente` | `pendente` |
| `acesso_usuario` | `situacao` | **livre (sem enum/CHECK)** |  |
| `tarefa_colunas` | `status` | `backlog`, `cancelled`, `doing`, `done`, `todo`, `waiting` |  |
| `tarefas` | `status` | `backlog`, `cancelled`, `doing`, `done`, `todo`, `waiting` | `todo` |
| `tarefas` | `status_mudou_em` | **livre (sem enum/CHECK)** | `now` |
| `tarefa_ferias` | `situacao` | `cancelada`, `encerrada`, `marcada` |  |
| `tarefa_robo_execucoes` | `status` | `erro`, `ignorada`, `morta`, `ok`, `pendente` | `pendente` |
| `tarefa_robo_passos` | `status` | `desfeito`, `erro`, `ok`, `pulado`, `sem_destino` |  |

### E.2 Mapas de transição declarados no código

_nenhum mapa explícito encontrado — transições só existem implicitamente nos `if`s (veja E.3)_

### E.3 Valores de status usados no código (escreve / compara / filtra)

| Campo | Valor | Uso | Onde |
|---|---|---|---|
| `type` | `APPROVAL_REQUIRED` | escreve | `supabase/functions/evaluate-driver/index.ts`<br>`supabase/functions/lalamove-api/index.ts` |
| `type` | `CAR` | compara | `src/components/map/MapLegend.tsx` |
| `type` | `CLEAR_CACHE` | compara, escreve | `public/sw.js`<br>`src/hooks/useServiceWorker.ts` |
| `type` | `Caminhão` | compara | `src/pages/reports/ReportDistributionTab.tsx` |
| `type` | `Carro` | compara | `src/pages/reports/ReportDistributionTab.tsx` |
| `type` | `DAMAGE` | compara | `supabase/functions/_shared/messaging/inbound-actions.ts` |
| `type` | `DRIVER_BLOCKED` | escreve | `supabase/functions/evaluate-driver/index.ts` |
| `type` | `DRIVER_NO_CONFIRMATION` | escreve, filtra | `supabase/functions/_shared/messaging/auto-notices.ts`<br>`supabase/functions/zapp-callback/inbound-exec.ts` |
| `type` | `DRIVER_OPT_OUT` | escreve, filtra | `supabase/functions/zapp-callback/inbound-exec.ts` |
| `type` | `DRIVER_STOPPED` | compara, escreve, filtra | `src/hooks/usePredictiveAnalysis.ts`<br>`supabase/functions/check-driver-alerts/index.ts` |
| `type` | `Feature` | escreve | `src/components/map/GeoHeatmap.tsx`<br>`src/components/map/OrderTrackingMap.tsx`<br>`src/components/map/hooks/useMapMarkers.ts`<br>`src/components/map/liveMap/useMapSelection.ts`<br>`src/components/map/mapLayers.ts`<br>… +1 |
| `type` | `FeatureCollection` | escreve | `src/components/map/GeoHeatmap.tsx`<br>`src/components/map/OrderTrackingMap.tsx`<br>`src/components/map/mapLayers.ts`<br>`src/hooks/mapbox/types.ts` |
| `type` | `GEO_BUDGET_WARNING` | escreve | `supabase/functions/geo-gateway/index.ts` |
| `type` | `GET_VERSION` | compara, escreve | `public/sw.js`<br>`src/hooks/useServiceWorker.ts` |
| `type` | `INTEGRATION_FAILURE` | escreve, filtra | `supabase/functions/evaluate-driver/index.ts`<br>`supabase/functions/geo-gateway/error-monitor.ts`<br>`supabase/functions/lalamove-api/index.ts`<br>`supabase/functions/lalamove-gateway/index.ts`<br>`supabase/functions/lalamove-token-refresh/index.ts` |
| `type` | `LineString` | escreve | `src/components/map/hooks/useMapMarkers.ts`<br>`src/components/map/mapLayers.ts`<br>`src/hooks/mapbox/helpers.ts`<br>`src/hooks/useMapbox.ts` |
| `type` | `MESSAGING_BUDGET_EXCEEDED` | escreve | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `type` | `MESSAGING_BUDGET_WARNING` | escreve | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `type` | `MESSAGING_CALLBACK_STUCK` | escreve | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `type` | `MESSAGING_CHANNEL_DOWN` | escreve | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `type` | `MESSAGING_FAILURE_RATE` | escreve | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `type` | `MISSING_POD` | escreve, filtra | `supabase/functions/check-driver-alerts/index.ts`<br>`supabase/functions/zapp-callback/inbound-exec.ts` |
| `type` | `MOTORCYCLE` | compara | `src/components/map/MapLegend.tsx` |
| `type` | `Moto` | compara | `src/pages/reports/ReportDistributionTab.tsx` |
| `type` | `NAVIGATION_REGRESSION` | filtra | `src/hooks/useNavegacaoRegressoes.ts` |
| `type` | `OPERATOR_ATTENTION` | escreve | `supabase/functions/zapp-callback/inbound-exec.ts` |
| `type` | `ORDER_CANCELLED` | escreve | `supabase/functions/lalamove-api/index.ts` |
| `type` | `Point` | compara, escreve | `src/components/map/GeoHeatmap.tsx`<br>`src/components/map/OrderTrackingMap.tsx`<br>`src/components/orders/AddressAutocomplete.tsx`<br>`src/hooks/mapbox/helpers.ts` |
| `type` | `Polygon` | escreve | `src/components/map/liveMap/useMapSelection.ts`<br>`src/components/map/mapLayers.ts`<br>`src/hooks/mapbox/types.ts` |
| `type` | `ROUTE_DEVIATION` | compara, escreve, filtra | `src/hooks/usePredictiveAnalysis.ts`<br>`supabase/functions/check-driver-alerts/index.ts` |
| `type` | `SKIP_WAITING` | compara, escreve | `public/sw.js`<br>`src/hooks/useServiceWorker.ts` |
| `type` | `STOP` | escreve | `supabase/functions/_shared/contract.fixtures.ts` |
| `type` | `SUPPLIER_DELAY_NOTICE` | escreve | `supabase/functions/check-driver-alerts/index.ts` |
| `type` | `SYNC_PENDING_ACTIONS` | compara, escreve | `public/sw.js`<br>`src/hooks/useServiceWorker.ts` |
| `type` | `TEST` | escreve | `supabase/functions/test-notification/index.ts` |
| `type` | `TRUCK` | compara | `src/components/map/MapLegend.tsx` |
| `type` | `Tipo` | escreve | `src/pages/externalData/ExternalRecordDialog.tsx` |
| `type` | `VAN` | compara | `src/components/map/MapLegend.tsx` |
| `type` | `Van` | compara | `src/pages/reports/ReportDistributionTab.tsx` |
| `type` | `alert` | compara, escreve | `src/components/CommandPaletteEnhanced.tsx`<br>`src/components/ui/activity-timeline.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/usePushNotifications.ts`<br>`src/hooks/useRealtimeSubscriptions.ts`<br>… +2 |
| `type` | `all` | compara | `src/components/ui/activity-timeline.tsx` |
| `type` | `approval` | compara, escreve | `src/components/CommandPaletteEnhanced.tsx`<br>`src/components/ui/activity-timeline.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/usePushNotifications.ts`<br>`src/pages/dashboard/useDashboardDerived.ts` |
| `type` | `approve` | compara, escreve | `src/hooks/useOfflineStorage.ts`<br>`src/pages/ApprovalsPage.tsx` |
| `type` | `area_hotspot` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `array` | escreve | `supabase/functions/_shared/describe.ts` |
| `type` | `authentication` | compara | `supabase/functions/passkey-login/verify.ts` |
| `type` | `beep` | escreve | `src/hooks/useSoundSettings.ts` |
| `type` | `block` | escreve | `src/components/drivers/BulkActions.tsx` |
| `type` | `blocked_ip` | compara, escreve | `src/hooks/useSecurityPushNotifications.ts` |
| `type` | `boolean` | escreve | `supabase/functions/_shared/describe.ts` |
| `type` | `capacity_issue` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `chime` | escreve | `src/hooks/useSoundSettings.ts` |
| `type` | `circle` | escreve | `src/components/map/GeoHeatmap.tsx`<br>`src/components/map/OrderTrackingMap.tsx` |
| `type` | `csp-violation` | compara | `supabase/functions/telemetry-csp-report/report.ts` |
| `type` | `delivery` | compara, escreve | `src/components/ui/activity-timeline.tsx`<br>`src/components/ui/timeline-item.tsx`<br>`src/pages/dashboard/useDashboardDerived.ts` |
| `type` | `delivery_delay` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `driver` | compara, escreve | `src/components/CommandPaletteEnhanced.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/usePushNotifications.ts` |
| `type` | `driver_risk` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `driver_stopped` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `email` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `eta_refresh` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `evaluation` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `failed_login` | compara, escreve | `src/hooks/useSecurityPushNotifications.ts` |
| `type` | `fill` | escreve | `src/components/map/mapLayers.ts` |
| `type` | `geo_backfill` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `geojson` | escreve | `src/components/map/GeoHeatmap.tsx`<br>`src/components/map/OrderTrackingMap.tsx`<br>`src/components/map/hooks/useMapMarkers.ts`<br>`src/components/map/mapLayers.ts` |
| `type` | `heatmap` | escreve | `src/components/map/GeoHeatmap.tsx`<br>`src/components/map/mapLayers.ts` |
| `type` | `incident` | compara | `src/components/ui/activity-timeline.tsx` |
| `type` | `lalamove_sync` | compara, escreve | `supabase/functions/_shared/contract.fixtures.ts`<br>`supabase/functions/job-worker/index.ts` |
| `type` | `line` | escreve | `src/components/map/OrderTrackingMap.tsx`<br>`src/components/map/hooks/useMapMarkers.ts`<br>`src/components/map/mapLayers.ts` |
| `type` | `magiclink` | escreve | `src/hooks/useWebAuthn.ts`<br>`supabase/functions/passkey-login/index.ts` |
| `type` | `message_fallback` | compara, escreve | `supabase/functions/_shared/messaging/fallback.ts`<br>`supabase/functions/job-worker/index.ts` |
| `type` | `mfa_session` | escreve | `src/hooks/useSecurityPushNotifications.ts` |
| `type` | `neighborhood` | escreve | `src/hooks/mapbox/helpers.ts` |
| `type` | `network` | escreve | `src/components/orders/AddressAutocomplete.tsx` |
| `type` | `new_device` | compara, escreve | `src/hooks/useSecurityPushNotifications.ts` |
| `type` | `notification` | compara, escreve | `src/hooks/useSoundSettings.ts`<br>`supabase/functions/job-worker/index.ts`<br>`supabase/functions/send-notification/index.ts` |
| `type` | `null` | escreve | `supabase/functions/_shared/describe.ts` |
| `type` | `number` | escreve | `supabase/functions/_shared/describe.ts` |
| `type` | `object` | escreve | `supabase/functions/_shared/describe.ts` |
| `type` | `order` | compara, escreve | `src/components/CommandPaletteEnhanced.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/usePushNotifications.ts`<br>`supabase/functions/lalamove-uapi/index.ts` |
| `type` | `ping` | escreve | `src/hooks/useSoundSettings.ts` |
| `type` | `place` | escreve | `src/hooks/mapbox/helpers.ts` |
| `type` | `pod_fetch` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `postcode` | escreve | `src/hooks/mapbox/helpers.ts` |
| `type` | `public-key` | escreve | `src/hooks/useWebAuthn.ts` |
| `type` | `quota` | compara, escreve | `src/components/orders/AddressAutocomplete.tsx` |
| `type` | `raster` | escreve | `src/components/map/mapLayers.ts` |
| `type` | `region` | escreve | `src/hooks/mapbox/helpers.ts` |
| `type` | `registration` | compara | `supabase/functions/passkey-register/index.ts` |
| `type` | `reject` | compara | `src/pages/ApprovalsPage.tsx` |
| `type` | `route_deviation` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `route_plan` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `silent` | escreve | `src/hooks/useSoundSettings.ts` |
| `type` | `sla_breach` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `slack` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `spring` | escreve | `src/components/ui/dataRefreshIndicator/FloatingVariant.tsx`<br>`src/components/ui/fab-variants.tsx`<br>`src/components/ui/micro-interactions.tsx`<br>`src/components/ui/motion-variants.ts`<br>`src/components/ui/motion.tsx`<br>… +15 |
| `type` | `string` | compara, escreve | `supabase/functions/_shared/describe.ts`<br>`supabase/functions/job-worker/index.ts` |
| `type` | `symbol` | escreve | `src/components/map/GeoHeatmap.tsx` |
| `type` | `test` | escreve | `src/hooks/usePushNotifications.ts` |
| `type` | `text` | escreve | `supabase/functions/_shared/channels/sms.ts` |
| `type` | `update` | compara, escreve | `src/hooks/useServiceWorker.ts`<br>`src/pages/ApprovalsPage.tsx` |
| `type` | `vector` | escreve | `src/components/map/mapLayers.ts` |
| `type` | `web-vitals` | escreve | `src/utils/webVitals.ts` |
| `type` | `webhook` | compara, escreve | `supabase/functions/_shared/contract.fixtures.ts`<br>`supabase/functions/job-worker/index.ts` |
| `type` | `whatsapp` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `whitelist` | escreve | `src/pages/drivers/DriverCard.tsx`<br>`src/pages/drivers/useDriversPageController.tsx` |
| `type` | `window` | escreve | `public/sw.js` |
| `step` | `creating` | compara | `src/components/orders/NewOrderDialog.tsx` |
| `step` | `done` | compara | `src/components/orders/NewOrderDialog.tsx` |
| `step` | `form` | compara | `src/components/orders/NewOrderDialog.tsx` |
| `step` | `quoted` | compara | `src/components/orders/NewOrderDialog.tsx` |
| `step` | `quoting` | compara | `src/components/orders/NewOrderDialog.tsx` |
| `step` | `scan` | compara | `src/components/auth/MFAEnroll.tsx` |
| `step` | `start` | compara | `src/components/auth/MFAEnroll.tsx` |
| `status` | `ALL` | compara | `src/hooks/useNotificationHistory.ts`<br>`src/pages/DriversPage.tsx`<br>`src/pages/IncidentsPage.tsx`<br>`src/pages/OrdersPage.tsx`<br>`src/services/orders.ts` |
| `status` | `APPROVED` | compara, escreve, filtra | `src/components/drivers/DriverProfileModal.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useMetrics.ts`<br>`src/hooks/useRealtimeSubscriptions.ts`<br>`src/pages/approvals/ApprovalCard.tsx`<br>… +3 |
| `status` | `ASSIGNING_DRIVER` | compara, escreve | `src/lib/lalamoveOrderEdit.ts`<br>`supabase/functions/lalamove-api/index.ts`<br>`supabase/functions/lalamove-webhook/index.ts` |
| `status` | `BLACKLIST` | compara, escreve | `src/components/drivers/DriverProfileModal.tsx`<br>`src/components/drivers/DriverProfileTabs.tsx`<br>`src/hooks/useMetrics.ts`<br>`src/pages/drivers/DriverCard.tsx`<br>`src/pages/drivers/useDriversPageController.tsx`<br>… +2 |
| `status` | `BLOCKED` | compara, escreve | `src/components/drivers/DriverProfileModal.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useMetrics.ts`<br>`src/pages/drivers/DriverCard.tsx`<br>`src/services/drivers.ts`<br>… +2 |
| `status` | `CANCELLED` | compara, escreve | `src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useDeliveryMetrics.ts`<br>`src/pages/reports/useReportData.ts`<br>`supabase/functions/evaluate-driver/index.ts`<br>`supabase/functions/lalamove-api/index.ts` |
| `status` | `COMPLETED` | compara, filtra | `src/components/dashboard/ordersTable/config.ts`<br>`src/hooks/useAnalyticsData.ts`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useDashboardStats.ts`<br>`src/hooks/useDeliveryHeatmapData.ts`<br>… +6 |
| `status` | `CONSUMED` | escreve | `supabase/functions/lalamove-api/index.ts` |
| `status` | `DELIVERING` | compara | `src/lib/lalamoveOrderEdit.ts` |
| `status` | `DLQ` | compara | `src/hooks/useJobQueue.ts` |
| `status` | `DRIVER_CHANGED` | escreve | `supabase/functions/lalamove-api/index.ts` |
| `status` | `Disponível` | compara | `src/components/ui/hover-preview.tsx` |
| `status` | `EXPIRED` | escreve | `supabase/functions/lalamove-api/index.ts` |
| `status` | `Entregue` | compara | `src/components/ui/hover-preview.tsx` |
| `status` | `FAILED` | compara, filtra | `src/hooks/useJobQueue.ts`<br>`src/pages/JobQueuePage.tsx` |
| `status` | `OK` | compara | `supabase/functions/geo-gateway/providers/google.ts` |
| `status` | `ON_GOING` | compara, escreve | `src/components/dashboard/ordersTable/OrderCard.tsx`<br>`src/components/dashboard/ordersTable/OrdersTableDesktop.tsx`<br>`src/components/dashboard/ordersTable/config.ts`<br>`src/components/orders/orderDetail/GuardianIntelligenceSection.tsx`<br>`src/pages/orders/OrderCard.tsx`<br>… +2 |
| `status` | `OPEN` | compara | `src/pages/IncidentsPage.tsx` |
| `status` | `OVER_QUERY_LIMIT` | compara | `supabase/functions/geo-gateway/providers/google.ts` |
| `status` | `PENDING` | compara, escreve, filtra | `src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useDashboardStats.ts`<br>`src/hooks/useJobQueue.ts`<br>`src/hooks/useMetrics.ts`<br>`src/hooks/usePredictiveAnalysis.ts`<br>… +7 |
| `status` | `PENDING_APPROVAL` | compara, escreve | `src/components/drivers/DriverProfileModal.tsx`<br>`src/hooks/useMetrics.ts`<br>`src/pages/drivers/DriverCard.tsx`<br>`src/pages/drivers/useDriversPageController.tsx`<br>`src/services/drivers.ts`<br>… +2 |
| `status` | `PICKED_UP` | compara, escreve | `src/components/dashboard/ordersTable/config.ts`<br>`src/lib/lalamoveOrderEdit.ts`<br>`supabase/functions/lalamove-webhook/index.ts` |
| `status` | `PROCESSING` | compara | `src/pages/JobQueuePage.tsx` |
| `status` | `REJECTED` | compara, filtra | `src/hooks/useDeliveryMetrics.ts`<br>`src/hooks/useMetrics.ts`<br>`src/hooks/useRealtimeSubscriptions.ts`<br>`src/services/drivers.ts` |
| `status` | `REQUEST_DENIED` | compara | `supabase/functions/geo-gateway/providers/google.ts` |
| `status` | `SUBSCRIBED` | compara | `src/lib/activeDeliveries.ts` |
| `status` | `Situação` | escreve | `src/pages/externalData/ExternalRecordDialog.tsx` |
| `status` | `WHITELIST` | compara, escreve | `src/components/drivers/DriverProfileModal.tsx`<br>`src/hooks/useMetrics.ts`<br>`src/pages/drivers/DriverCard.tsx`<br>`src/pages/drivers/useDriversPageController.tsx`<br>`src/services/drivers.ts`<br>… +1 |
| `status` | `ZERO_RESULTS` | compara | `supabase/functions/geo-gateway/providers/google.ts` |
| `status` | `all` | compara, escreve | `src/hooks/advancedReports/resumos.ts`<br>`src/hooks/advancedReports/tipos.ts`<br>`src/hooks/useMessaging.ts`<br>`src/pages/AdvancedReportsPage.tsx`<br>`src/services/passwordResetRequests.ts` |
| `status` | `approved` | compara, escreve | `src/hooks/usePasswordResetActions.ts`<br>`src/pages/PasswordResetApprovalsPage.tsx` |
| `status` | `at_risk` | compara | `src/pages/SLODashboardPage.tsx` |
| `status` | `breached` | compara | `src/pages/SLODashboardPage.tsx` |
| `status` | `completed` | compara | `src/components/ui/timeline-item.tsx` |
| `status` | `degraded` | compara, escreve | `src/hooks/healthChecks.ts`<br>`src/lib/lalamove-config.ts`<br>`src/pages/SystemHealthPage.tsx`<br>`supabase/functions/check-external-api/classify.ts`<br>`supabase/functions/check-external-api/espelhos.ts`<br>… +1 |
| `status` | `delivered` | compara, escreve | `src/hooks/useMessaging.ts`<br>`src/hooks/useMessagingMetrics.ts`<br>`src/hooks/useNotificationHistory.ts`<br>`supabase/functions/_shared/channels/sms.ts`<br>`supabase/functions/_shared/contract.fixtures.ts`<br>… +1 |
| `status` | `down` | compara, escreve | `src/hooks/healthChecks.ts`<br>`src/lib/lalamove-config.ts`<br>`src/pages/SystemHealthPage.tsx`<br>`supabase/functions/check-external-api/classify.ts`<br>`supabase/functions/check-external-api/espelhos.ts`<br>… +1 |
| `status` | `duplicate` | compara | `supabase/functions/_shared/channels/zapp.ts` |
| `status` | `entregue` | compara, escreve | `supabase/functions/_shared/channels/sms.ts`<br>`supabase/functions/_shared/contract.fixtures.ts` |
| `status` | `enviado` | compara | `supabase/functions/_shared/channels/sms.ts` |
| `status` | `expired` | compara | `src/hooks/useNotificationHistory.ts`<br>`supabase/functions/job-worker/message-fallback.ts` |
| `status` | `failed` | compara, escreve | `src/components/orders/orderDetail/CommunicationSection.tsx`<br>`src/components/ui/timeline-item.tsx`<br>`src/hooks/useCacheViews.ts`<br>`src/hooks/useMessaging.ts`<br>`src/hooks/useNotificationHistory.ts`<br>… +7 |
| `status` | `falha` | compara | `supabase/functions/_shared/channels/sms.ts` |
| `status` | `falhou` | compara | `src/components/lalamove/UapiWriteQueueNotice.tsx` |
| `status` | `fulfilled` | compara | `src/hooks/useDashboardStats.ts`<br>`src/hooks/useLalamove.ts` |
| `status` | `geocoded` | compara | `supabase/functions/job-worker/index.ts` |
| `status` | `healthy` | compara | `src/pages/SLODashboardPage.tsx` |
| `status` | `in_progress` | compara | `src/components/ui/timeline-item.tsx` |
| `status` | `invalid` | compara, escreve | `supabase/functions/_shared/messaging/notify-driver.ts`<br>`supabase/functions/job-worker/index.ts` |
| `status` | `morto` | compara | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `status` | `not_found` | compara | `supabase/functions/job-worker/index.ts` |
| `status` | `number` | compara | `src/lib/geo-gateway.ts` |
| `status` | `ok` | compara, escreve | `src/hooks/healthChecks.ts`<br>`src/hooks/useGeoAdmin.ts`<br>`src/hooks/useSystemHealthExpanded.ts`<br>`src/pages/MapsSettingsPage.tsx`<br>`src/pages/SystemHealthPage.tsx`<br>… +5 |
| `status` | `pendente` | escreve | `src/hooks/useLalamoveUapi.ts` |
| `status` | `pending` | compara, filtra | `src/components/ui/timeline-item.tsx`<br>`src/hooks/useNotificationHistory.ts`<br>`src/hooks/usePasswordResetActions.ts`<br>`src/pages/PasswordResetApprovalsPage.tsx`<br>`supabase/functions/password-reset-request/index.ts` |
| `status` | `planned` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `queued` | compara, escreve | `src/hooks/useMessaging.ts`<br>`src/hooks/useNotificationHistory.ts`<br>`supabase/functions/_shared/messaging/manual.ts`<br>`supabase/functions/_shared/messaging/notify-driver.ts`<br>`supabase/functions/zapp-callback/index.ts` |
| `status` | `read` | compara | `src/hooks/useMessaging.ts`<br>`src/hooks/useMessagingMetrics.ts`<br>`src/hooks/useNotificationHistory.ts` |
| `status` | `refreshed` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `rejected` | compara, escreve | `src/hooks/useDashboardStats.ts`<br>`src/hooks/usePasswordResetActions.ts`<br>`src/pages/PasswordResetApprovalsPage.tsx` |
| `status` | `sent` | compara, escreve | `src/hooks/useMessaging.ts`<br>`src/hooks/useNotificationHistory.ts`<br>`supabase/functions/_shared/channels/sms.ts`<br>`supabase/functions/_shared/channels/zapp.ts`<br>`supabase/functions/_shared/messaging/manual.ts`<br>… +3 |
| `status` | `skipped` | escreve | `supabase/functions/job-worker/index.ts`<br>`supabase/functions/job-worker/message-fallback.ts` |
| `status` | `stale` | compara | `src/pages/CacheMonitoringPage.tsx` |
| `status` | `string` | compara | `supabase/functions/_shared/channels/zapp.ts`<br>`supabase/functions/lalamove-api/index.ts`<br>`supabase/functions/lalamove-api/proofsSync.ts`<br>`supabase/functions/zapp-callback/ledger.ts` |
| `status` | `success` | compara, escreve | `src/hooks/useCacheViews.ts`<br>`src/pages/CacheMonitoringPage.tsx` |
| `status` | `suppressed` | compara, escreve | `src/hooks/useMessaging.ts`<br>`src/hooks/useNotificationHistory.ts`<br>`supabase/functions/_shared/messaging/manual.ts`<br>`supabase/functions/_shared/messaging/notify-driver.ts` |
| `status` | `synced` | escreve | `src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx` |
| `status` | `syncing` | compara | `src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx` |
| `status` | `uncertain` | compara | `src/hooks/useNotificationHistory.ts` |
| `status` | `undelivered` | compara | `src/components/orders/orderDetail/CommunicationSection.tsx` |
| `status` | `unknown` | compara, escreve | `src/hooks/healthChecks.ts`<br>`src/pages/MapsSettingsPage.tsx`<br>`supabase/functions/_shared/messaging/notify-driver.ts`<br>`supabase/functions/check-external-api/index.ts` |
| `status` | `update_error` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `updated` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `valid` | compara | `supabase/functions/_shared/messaging/notify-driver.ts` |
| `status` | `verified` | compara, escreve | `src/components/auth/MFASettings.tsx`<br>`src/hooks/useMFA.ts`<br>`src/pages/SecurityDashboardPage.tsx`<br>`supabase/functions/lalamove-uapi/index.ts` |
| `role` | `admin` | compara, escreve, filtra | `src/lib/roles.ts`<br>`src/pages/PermissionsPage.tsx`<br>`src/pages/ProfilePage.tsx`<br>`supabase/functions/_shared/auth.ts`<br>`supabase/functions/geo-admin/index.ts`<br>… +2 |
| `role` | `assistant` | compara, escreve | `src/components/dashboard/AIRouteChatbot.tsx` |
| `role` | `delivery_contact` | compara, escreve | `supabase/functions/job-worker/index.ts`<br>`supabase/functions/send-notification/index.ts` |
| `role` | `driver` | compara, escreve | `supabase/functions/_shared/messaging/dispatch.ts`<br>`supabase/functions/_shared/messaging/manual.ts`<br>`supabase/functions/_shared/messaging/router.ts`<br>`supabase/functions/zapp-callback/ledger.ts` |
| `role` | `internal` | escreve | `supabase/functions/zapp-callback/index.ts` |
| `role` | `manager` | compara | `src/lib/roles.ts`<br>`src/pages/PermissionsPage.tsx` |
| `role` | `operator` | compara | `src/lib/roles.ts`<br>`src/pages/PermissionsPage.tsx` |
| `role` | `option` | compara | `src/components/ui/accessible-card.tsx` |
| `role` | `pickup_contact` | escreve | `supabase/functions/_shared/messaging/router.ts`<br>`supabase/functions/job-worker/index.ts` |
| `role` | `service_role` | compara | `supabase/functions/_shared/auth.ts`<br>`supabase/functions/geo-admin/index.ts`<br>`supabase/functions/geo-gateway/rate-limit.ts`<br>`supabase/functions/route-analyzer/gate.ts`<br>`supabase/functions/send-notification/escalation.ts`<br>… +1 |
| `role` | `string` | compara | `supabase/functions/_shared/auth.ts`<br>`supabase/functions/send-notification/recipients.ts` |
| `role` | `supplier` | escreve | `supabase/functions/check-driver-alerts/index.ts`<br>`supabase/functions/lalamove-webhook/index.ts` |
| `role` | `system` | escreve | `supabase/functions/route-analyzer/index.ts` |
| `role` | `user` | compara, escreve | `src/components/dashboard/AIRouteChatbot.tsx`<br>`supabase/functions/route-analyzer/index.ts` |
| `role` | `viewer` | compara, escreve | `src/lib/roles.ts`<br>`src/pages/RolesPage.tsx` |
| `last_status` | `succeeded` | compara | `src/components/health/CronJobsHealthPanel.tsx` |
| `tipo` | `acessibilidade-alterada` | compara, escreve | `src/hooks/useAccessibilitySettings.ts`<br>`src/lib/uiChannel.ts` |
| `tipo` | `formulario` | compara | `src/components/layout/RouteSkeleton.tsx` |
| `tipo` | `grupo` | compara, escreve | `supabase/functions/_shared/messaging/colaboradores-dp.ts`<br>`supabase/functions/send-notification/index.ts`<br>`supabase/functions/test-notification/index.ts` |
| `tipo` | `lista` | compara | `src/components/layout/RouteSkeleton.tsx` |
| `tipo` | `mapa` | compara | `src/components/layout/RouteSkeleton.tsx` |
| `tipo` | `menu-categorias` | compara, escreve | `src/components/layout/MobileSidebar.tsx`<br>`src/components/layout/Sidebar.tsx`<br>`src/lib/uiChannel.ts` |
| `tipo` | `menu-lateral` | compara, escreve | `src/components/layout/Sidebar.tsx`<br>`src/lib/uiChannel.ts` |
| `tipo` | `painel` | compara | `src/components/layout/RouteSkeleton.tsx` |
| `tipo` | `pedido-criado` | compara, escreve | `src/components/orders/newOrder/useOrderSubmission.ts`<br>`src/hooks/useSincroniaEntreAbas.ts`<br>`src/lib/uiChannel.ts` |
| `tipo` | `registration` | escreve | `supabase/functions/passkey-register/index.ts` |
| `tipo` | `telefone` | escreve | `supabase/functions/_shared/messaging/colaboradores-dp.ts` |
| `tipo` | `tema-alterado` | compara, escreve | `src/hooks/useTheme.ts`<br>`src/lib/uiChannel.ts` |
| `tipo` | `tipo_invalido` | escreve | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| `tracking_status` | `ACTIVE` | compara, escreve, filtra | `src/components/orders/orderDetail/useOrderDetailData.ts`<br>`src/hooks/useSLAMetrics.ts`<br>`src/lib/activeDeliveries.ts`<br>`supabase/functions/check-driver-alerts/index.ts`<br>`supabase/functions/job-worker/index.ts`<br>… +1 |
| `tracking_status` | `INACTIVE` | compara | `src/components/map/hooks/useTrackingData.ts` |
| `notification_status` | `no_recipient` | compara | `src/components/orders/OrderGeoEvents.tsx` |
| `notification_status` | `queued` | filtra | `supabase/functions/send-notification/index.ts` |
| `state` | `CLOSED` | escreve | `src/utils/circuitBreaker.ts` |
| `state` | `OPEN` | compara | `src/utils/circuitBreaker.ts` |
| `state` | `UF` | escreve | `src/pages/externalData/ExternalRecordDialog.tsx` |
| `state` | `connected` | compara | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `state` | `current` | compara | `src/components/orders/StatusTimeline.tsx` |
| `state` | `done` | compara | `src/components/orders/StatusTimeline.tsx` |
| `state` | `down` | compara | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `state` | `installed` | compara | `src/hooks/useServiceWorker.ts` |
| `state` | `joined` | compara | `src/hooks/healthChecks.ts` |
| `state` | `object` | compara | `src/lib/voltaNavegacao.ts` |
| `state` | `suspended` | compara | `src/utils/alertSounds.ts` |
| `estado` | `aberto` | escreve | `supabase/functions/_shared/resilienciaIntegracao.ts` |
| `estado` | `fechado` | escreve | `supabase/functions/_shared/resilienciaIntegracao.ts` |
| `estado` | `meia_abertura` | escreve | `supabase/functions/_shared/resilienciaIntegracao.ts` |
| `estado` | `pendente` | compara | `src/components/ui/stepper.tsx` |
| `p_queue_status` | `APPROVED` | escreve | `src/hooks/useApprovalActions.ts` |
| `p_queue_status` | `REJECTED` | escreve | `src/hooks/useApprovalActions.ts` |
| `p_driver_status` | `BLACKLIST` | escreve | `src/hooks/useApprovalActions.ts` |
| `p_driver_status` | `WHITELIST` | escreve | `src/hooks/useApprovalActions.ts`<br>`src/services/drivers.ts` |
| `refresh_status` | `success` | escreve | `src/hooks/useCacheViews.ts` |
| `approval_status` | `PENDING` | escreve | `src/integrations/supabase/types.ts` |
| `pop_status` | `picked_up` | escreve | `supabase/functions/lalamove-webhook/index.ts`<br>`supabase/functions/zapp-callback/inbound-exec.ts` |
| `lalamove_status` | `string` | compara | `supabase/functions/lalamove-webhook/orderStatusUpdate.ts` |
| `pod_status` | `NOT_REQUIRED` | compara | `supabase/migrations/20251224181640_86877442-4075-4c58-8fcf-7a698b3af567.sql` |
| `pod_status` | `delivered` | escreve | `supabase/functions/zapp-callback/inbound-exec.ts` |
| `whatsapp_status` | `invalid` | escreve | `supabase/functions/zapp-callback/ledger.ts` |
| `whatsapp_status` | `valid` | escreve | `supabase/functions/zapp-callback/ledger.ts` |

### E.4 Enums e listas de valores

| Nome | Valores | Onde |
|---|---|---|
| order_status | `PENDING`, `ASSIGNING_DRIVER`, `ON_GOING`, `PICKED_UP`, `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED` | banco |
| vehicle_type | `MOTORCYCLE`, `CAR`, `VAN`, `TRUCK` | banco |
| driver_status | `APPROVED`, `PENDING_APPROVAL`, `BLOCKED`, `WHITELIST`, `BLACKLIST` | banco |
| incident_type | `ROUTE_DEVIATION`, `LONG_STOP`, `LATE_DELIVERY`, `CUSTOMER_COMPLAINT`, `DAMAGE`, `OTHER` | banco |
| incident_severity | `LOW`, `MEDIUM`, `HIGH`, `CRITICAL` | banco |
| alert_type | `DRIVER_BLOCKED`, `ROUTE_DEVIATION`, `DRIVER_STOPPED`, `LATE_DELIVERY`, `APPROVAL_REQUIRED`, `ORDER_CANCELLED`, `DRIVER_APPROACHING_PICKUP`, `DRIVER_ARRIVED_PICKUP`, `DRIVER_APPROACHING_DELIVERY`, `DRIVER_ARRIVED_DELIVERY`, `ETA_DELAY`, `SUPPLIER_DELAY_NOTICE`, `MISSING_POD`, `GEO_BUDGET_WARNING` | banco |
| alert_severity | `INFO`, `WARNING`, `CRITICAL` | banco |
| approval_status | `PENDING`, `APPROVED`, `REJECTED` | banco |
| delivery_outcome | `SUCCESS`, `FAILED`, `DAMAGED`, `STOLEN`, `LATE`, `WRONG_ADDRESS`, `CUSTOMER_UNAVAILABLE` | banco |
| approval_priority | `LOW`, `MEDIUM`, `HIGH`, `URGENT`, `CRITICAL` | banco |
| app_role | `admin`, `manager`, `operator`, `viewer` | banco |
| BadgeVariant | default \| secondary \| destructive \| outline \| success \| warning \| info \| muted \| gradient \| gradient-success \| gradient-warning \| gradient-destructive \| glow \| glow-success \| glow-destructive \| live \| pending \| inactive | `src/components/dashboard/ordersTable/config.ts` |
| TipoDeEsqueleto | painel \| lista \| formulario \| mapa | `src/components/layout/route-skeleton-tipos.ts` |
| HeatmapMetric | volume \| cost \| delay | `src/components/map/heatmapTipos.ts` |
| HeatmapSeries | coletas \| entregas | `src/components/map/heatmapTipos.ts` |
| RasterProvider | osm \| esri-sat | `src/components/map/mapLayers.ts` |
| MarkerDensity | comfortable \| compact | `src/components/map/markerFactories.ts` |
| StatusFilter | ALL \| IN_TRANSIT \| STOPPED \| OFF_ROUTE | `src/components/map/types.ts` |
| EtaTrend | improving \| worsening \| stable | `src/components/map/hooks/useMapAlerts.ts` |
| ArquivoRejeitado | grande \| tipo | `src/components/orders/csvImport.ts` |
| ID_COLUMNS | 'orderId', 'order_id', 'OrderID', 'ID', 'id', 'lalamove_id', 'Número do Pedido', 'Order Number', | `src/components/orders/csvImport.ts` |
| CSV_MIME_TIPOS | 'text/csv', 'text/plain', 'application/vnd.ms-excel' | `src/components/orders/csvImport.ts` |
| Step | form \| quoting \| quoted \| creating \| done | `src/components/orders/newOrder/tipos.ts` |
| ContractName | lalamove-webhook \| evaluate-driver \| send-notification \| new-device-alert \| passkey-login \| passkey-register \| route-analyzer \| check-external-api \| test-notification \| geo-gateway \| check-driver-alerts \| escalate-alerts \| external-companies \| external-db-bridge \| get-mapbox-token \| lalamove-gateway \| lalamove-token-refresh \| llm-wh \| mcp-query \| simulate-driver-movement \| job-worker \| lalamove-api \| lalamove-uapi \| geo-admin \| login-guard \| web-vitals \| sms-callback \| send-manual-message \| password-reset-request \| zapp-callback \| dp-sync \| singu-sync \| mfa-session-log \| telemetry-csp-report | `src/contracts/schemas.generated.ts` |
| HealthStatus | ok \| degraded \| down \| unknown | `src/hooks/healthChecks.ts` |
| ThemeMode | light \| dark \| auto \| scheduled | `src/hooks/themeSettings.ts` |
| MotionPreference | auto \| on \| off | `src/hooks/useAccessibilitySettings.ts` |
| FontSizePreference | small \| medium \| large | `src/hooks/useAccessibilitySettings.ts` |
| AchievementId | first_approval \| speed_demon \| streak_5 \| streak_10 \| risk_master \| zero_alerts \| bulk_approver \| perfect_day \| early_bird \| night_owl | `src/hooks/useAchievementsSystem.tsx` |
| AchievementRarity | common \| uncommon \| rare \| epic \| legendary | `src/hooks/useAchievementsSystem.tsx` |
| GroupBy | none \| severity \| type \| time | `src/hooks/useAlertGrouping.ts` |
| SortBy | newest \| oldest \| severity | `src/hooks/useAlertGrouping.ts` |
| ViewMode | list \| compact | `src/hooks/useAlertGrouping.ts` |
| SeverityFilter | ALL \| CRITICAL \| WARNING \| INFO | `src/hooks/useAlertsUrlState.ts` |
| GroupBy | none \| severity \| type \| time | `src/hooks/useAlertsUrlState.ts` |
| SortBy | newest \| oldest \| severity | `src/hooks/useAlertsUrlState.ts` |
| ViewMode | list \| compact | `src/hooks/useAlertsUrlState.ts` |
| ExternalTable | companies \| customers \| suppliers \| carriers \| contacts \| supplier_branches \| employees | `src/hooks/useExternalData.ts` |
| FusePreset | strict \| balanced \| fuzzy | `src/hooks/useFuseSearch.ts` |
| GeoProviderName | mapbox \| google | `src/hooks/useGeoAdmin.ts` |
| GeoFunction | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| isochrone \| optimization \| tilequery | `src/hooks/useGeoAdmin.ts` |
| JOB_TYPES | 'notification', 'email', 'whatsapp', 'slack', 'lalamove_sync', 'pod_fetch', 'evaluation', 'webhook', 'message_fallback', 'geo_backfill', 'route_plan', 'eta_refresh', | `src/hooks/useJobQueue.ts` |
| FleetKind | favorites \| blocked | `src/hooks/useLalamoveUapi.ts` |
| TilesProvider | mapbox \| google \| off | `src/hooks/useMapProviderPolicy.ts` |
| MarkerDensity | comfortable \| compact | `src/hooks/useMapSettings.ts` |
| MapProvider | mapbox-dark \| mapbox-sat \| osm \| esri-sat \| google-roadmap \| google-hybrid \| google-3d | `src/hooks/useMapSettings.ts` |
| ChannelHealthStatus | ok \| atencao \| instavel \| sem_dados | `src/hooks/useMessaging.ts` |
| WHATSAPP_PROVIDERS | 'zapp', 'evolution', 'off' | `src/hooks/useMessaging.ts` |
| SMS_PROVIDERS | 'none', 'zenvia', 'comtele', 'twilio' | `src/hooks/useMessaging.ts` |
| MESSAGING_ROLES | 'driver', 'operator', 'manager', 'admin', 'customer', 'guardian', | `src/hooks/useMessaging.ts` |
| LEDGER_STATUSES | 'queued', 'sent', 'delivered', 'read', 'failed', 'suppressed', 'expired', | `src/hooks/useMessaging.ts` |
| OfflineSyncStatus | syncing \| synced \| error | `src/hooks/useOfflineStorage.ts` |
| NotificationPermission | default \| granted \| denied | `src/hooks/usePushNotifications.ts` |
| TelemetrySeverityFilter | all \| slow \| very_slow \| error | `src/hooks/useQueryTelemetry.ts` |
| TelemetryTimeFilter | 1h \| 6h \| 24h \| 7d \| custom | `src/hooks/useQueryTelemetry.ts` |
| PAGE_SIZE_OPTIONS | 25, 50, 100 | `src/hooks/useRecentOrders.ts` |
| SLOWindow | 1h \| 24h \| 7d \| 30d | `src/hooks/useSLOMetrics.ts` |
| SLOStatus | healthy \| at_risk \| breached | `src/hooks/useSLOMetrics.ts` |
| AlertPriority | CRITICAL \| URGENT \| HIGH \| MEDIUM \| LOW | `src/hooks/useSoundSettings.ts` |
| ToneType | beep \| chime \| alert \| notification \| ping \| silent | `src/hooks/useSoundSettings.ts` |
| TestNotificationChannel | whatsapp \| email \| slack \| n8n \| zapp_grupo \| zapp | `src/hooks/useTestNotification.ts` |
| PlataformaDeAtalho | mac \| outros | `src/hooks/useVoltarComAtalho.ts` |
| AcaoDaFila | aprovar \| rejeitar \| proximo \| anterior | `src/lib/atalhosFila.ts` |
| VARIANTES_ROTULO_VOLTAR | 'icone', 'icone+texto' | `src/lib/experiment.ts` |
| VARIANTES_FAB_MOBILE | 'com', 'sem' | `src/lib/experiment.ts` |
| NivelDeRisco | BAIXO \| MEDIO \| ALTO \| CRITICO | `src/lib/indicadorDeRisco.ts` |
| OrderOperation | edit \| cancel \| priorityFee \| changeDriver | `src/lib/lalamoveOrderEdit.ts` |
| CHANGE_DRIVER_REASONS | 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CHANGE', 'DRIVER_RUDE', 'DRIVER_ASKED_FOR_MORE_MONEY', | `src/lib/lalamoveReasons.ts` |
| CANCEL_ORDER_REASONS | 'USER_REQUESTED', 'INCORRECT_ORDER_DETAILS', 'WRONG_ADDRESS', 'MISTAKEN_ORDER', 'PRICE_TOO_HIGH', 'DELIVERY_ETA_TOO_LONG', 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CANCEL', 'DRIVER_ASKED_FOR_MORE_MONEY', 'NO_CAPACITY', 'OTHER', | `src/lib/lalamoveReasons.ts` |
| StageState | done \| current \| pending \| skipped \| aborted | `src/lib/lalamoveTimeline.ts` |
| OrderErrorField | senderPhone \| recipientPhone \| schedule \| address | `src/lib/orderErrors.ts` |
| UNSUPPORTED_OPERATORS | '=', '^', '$', '!', "'", '\|', '~' | `src/lib/orderSearch.ts` |
| PhoneKind | mobile \| landline | `src/lib/phone.ts` |
| PREVIEW_HOSTS_EXATOS | 'lovableproject.com', 'lovableproject-dev.com', 'beta.lovable.dev', | `src/lib/previewHosts.ts` |
| PREVIEW_HOSTS_SUFIXOS | '.lovableproject.com', '.lovableproject-dev.com', '.beta.lovable.dev', | `src/lib/previewHosts.ts` |
| PREVIEW_HOSTS_PREFIXOS | "id-preview--", "preview--" | `src/lib/previewHosts.ts` |
| RiskLevel | LOW \| MEDIUM \| HIGH \| CRITICAL | `src/lib/riskLevel.ts` |
| AppRole | admin \| manager \| operator \| viewer | `src/lib/roles.ts` |
| StatusLevel | operational \| attention \| critical \| info | `src/lib/statusPalette.ts` |
| TomDoTema | primary \| accent \| success \| warning \| destructive \| muted | `src/lib/toneClasses.ts` |
| SnapshotTone | live \| fresh \| stale | `src/lib/uapiSnapshot.ts` |
| UrgencyLevel | normal \| attention \| urgent \| critical | `src/lib/urgency.ts` |
| IDIOMAS_SUPORTADOS | 'pt-BR', 'en', 'es' | `src/lib/userPreferences.ts` |
| QueueDecision | APPROVED \| REJECTED | `src/services/drivers.ts` |
| ViaDeNavegacao | menu \| breadcrumb \| back-button \| browser-back \| swipe \| shortcut \| deep-link \| fab \| search \| programatico \| desconhecida | `src/services/navigationTelemetry.ts` |
| EVENTOS_DE_NAVEGACAO | 'route_change', 'back_click', 'fab_click', 'browser_back', 'overlay_open', 'overlay_close', 'wizard_step', 'wizard_abandon', 'guard_blocked', 'dead_end', 'rage_click', 'task_start', 'task_end', 'click_grid', | `src/services/navigationTelemetry.ts` |
| TAREFAS_CHAVE | 'criar_pedido', 'aprovar_motorista', 'achar_pedido', 'responder_alerta', | `src/services/navigationTelemetry.ts` |
| RiskLevel | LOW = 'LOW', MEDIUM = 'MEDIUM', HIGH = 'HIGH', CRITICAL = 'CRITICAL' | `src/types/driver.ts` |
| ProviderName | google \| mapbox | `src/types/geo.ts` |
| GeoFunction | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| isochrone \| optimization \| tilequery | `src/types/geo.ts` |
| GeoPrecision | exact \| high \| medium \| low \| unknown | `src/types/geo.ts` |
| GeoMode | searchbox \| geocoding | `src/types/geo.ts` |
| GeoProfile | driving-traffic \| driving \| walking \| cycling | `src/types/geo.ts` |
| SERVICE_TYPES | 'LALAGO', 'LALAPRO', 'LALAGOFOUR', 'CAR', 'CARFOURH', 'HATCHBACK', 'HATCHFOURH', 'UV_FIORINO', 'UV_4H', 'VAN', 'VANFOURH', 'TRUCK330', 'TRUCK3_5T', 'TRUCK_6H', | `src/types/lalamove.ts` |
| CITY_CODES | 'BR AJU', 'BR BEL', 'BR BHZ', 'BR BSB', 'BR CWB', 'BR FLN', 'BR FOR', 'BR GYN', 'BR MAO', 'BR POA', 'BR RAO', 'BR REC', 'BR RIO', 'BR SAO', 'BR SLZ', 'BR SSA', | `src/types/lalamove.ts` |
| ORDER_STATUSES | 'ASSIGNING_DRIVER', 'ON_GOING', 'PICKED_UP', 'DELIVERING', 'COMPLETED', 'CANCELED', 'REJECTED', 'EXPIRED', | `src/types/lalamove.ts` |
| ITEM_CATEGORIES | 'FOOD_PRODUCTS_OR_GROCERY', 'CONSTRUCTION_MATERIALS_OR_PARTS', 'RETAIL_AND_WHOLESALE_', 'FURNITURE_OR_HOME_APPLIANCES', 'FRAGILE_ITEMS', | `src/types/lalamove.ts` |
| HANDLING_INSTRUCTIONS | 'FRAGILE_OR_HANDLE_WITH_CARE', 'DO_NOT_STACK', 'KEEP_UPRIGHT', 'KEEP_DRY', 'NO_BENDING', | `src/types/lalamove.ts` |
| UAPI_POD_STATUS | 'PENDING', 'SIGNED', 'DELIVERED', 'FAILED', 'NOT_APPLICABLE' | `src/types/lalamove.ts` |
| CircuitState | CLOSED \| OPEN \| HALF-OPEN | `src/utils/circuitBreaker.ts` |
| ContractVersion | v1 \| v2 | `supabase/functions/_shared/contract.ts` |
| TIPOS_PUBLICADOS | 'corrida.status' | `supabase/functions/_shared/corridaEventos.ts` |
| GeoPrecision | exact \| high \| medium \| low \| unknown | `supabase/functions/_shared/geo-precision.ts` |
| NetworkGuardReason | OK \| COUNTRY_BLOCKED \| IP_NOT_WHITELISTED \| IP_BLOCKED \| WHITELIST_DISABLED | `supabase/functions/_shared/networkGuard.ts` |
| IP_HEADERS | 'cf-connecting-ip', 'x-vercel-forwarded-for', 'x-real-ip', 'x-forwarded-for', | `supabase/functions/_shared/networkGuard.ts` |
| COUNTRY_HEADERS | 'cf-ipcountry', 'x-vercel-ip-country' | `supabase/functions/_shared/networkGuard.ts` |
| STATUS_WAITING_DRIVER | 'PENDING', 'QUOTED', 'ASSIGNING_DRIVER' | `supabase/functions/_shared/order-status-vocabulary.ts` |
| STATUS_GOING_TO_PICKUP | 'MATCHED', 'ON_GOING' | `supabase/functions/_shared/order-status-vocabulary.ts` |
| STATUS_PICKED_UP | 'PICKED_UP', 'DELIVERING' | `supabase/functions/_shared/order-status-vocabulary.ts` |
| STATUS_FINISHED | 'COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED' | `supabase/functions/_shared/order-status-vocabulary.ts` |
| STATUS_CLOSED_ANY_SPELLING | ...STATUS_FINISHED, 'CANCELED', 'DELIVERED', | `supabase/functions/_shared/order-status-vocabulary.ts` |
| STATUS_IN_PROGRESS | ...STATUS_GOING_TO_PICKUP, ...STATUS_PICKED_UP | `supabase/functions/_shared/order-status-vocabulary.ts` |
| STATUS_LIVE | ...STATUS_WAITING_DRIVER, ...STATUS_GOING_TO_PICKUP, ...STATUS_PICKED_UP, | `supabase/functions/_shared/order-status-vocabulary.ts` |
| GEO_PICKUP_STATUSES | ...STATUS_WAITING_DRIVER, ...STATUS_GOING_TO_PICKUP | `supabase/functions/_shared/order-status-vocabulary.ts` |
| GEO_DELIVERY_STATUSES | ...STATUS_PICKED_UP, ...STATUS_GOING_TO_PICKUP | `supabase/functions/_shared/order-status-vocabulary.ts` |
| EstadoCircuito | fechado \| aberto \| meia_abertura | `supabase/functions/_shared/resilienciaIntegracao.ts` |
| RiskLevel | LOW \| MEDIUM \| HIGH \| CRITICAL | `supabase/functions/_shared/risk.ts` |
| ContractName | lalamove-webhook \| evaluate-driver \| send-notification \| new-device-alert \| passkey-login \| passkey-register \| route-analyzer \| check-external-api \| test-notification \| geo-gateway \| check-driver-alerts \| escalate-alerts \| external-companies \| external-db-bridge \| get-mapbox-token \| lalamove-gateway \| lalamove-token-refresh \| llm-wh \| mcp-query \| simulate-driver-movement \| job-worker \| lalamove-api \| lalamove-uapi \| geo-admin \| login-guard \| web-vitals \| sms-callback \| send-manual-message \| password-reset-request \| zapp-callback \| dp-sync \| singu-sync \| mfa-session-log \| telemetry-csp-report | `supabase/functions/_shared/schemas.ts` |
| TEMPLATE_VARS | "pickup_contact_name", "delivery_contact_name", "driver_name", "driver_plate", "eta_min", "distance_m", "share_link", "order_ref", "pickup_address", "delivery_address", "static_map_url", "action_link", | `supabase/functions/_shared/template.ts` |
| VehicleTypeEnum | MOTORCYCLE \| CAR \| VAN \| TRUCK | `supabase/functions/_shared/vehicleType.ts` |
| DeliveryStatus | sent \| delivered \| failed \| unknown | `supabase/functions/_shared/channels/sms.ts` |
| ErrorAction | fallback \| retry \| give_up \| alert | `supabase/functions/_shared/channels/zapp.ts` |
| CHANNEL_STATES | "connected", "connecting", "down" | `supabase/functions/_shared/messaging/channel-state.ts` |
| PlanAction | send \| shadow \| suppress | `supabase/functions/_shared/messaging/dispatch.ts` |
| DriverMessageReason | sem_telefone \| opt_out \| sem_rota \| evento_desligado \| sem_template \| horario_silencio \| limite_motorista \| sem_canal_disponivel \| orcamento_estourado \| modo_sombra | `supabase/functions/_shared/messaging/dispatch.ts` |
| IncidentType | LATE_DELIVERY \| DAMAGE \| CUSTOMER_COMPLAINT \| OTHER | `supabase/functions/_shared/messaging/inbound-actions.ts` |
| InboundIntent | optout \| problem \| arrived \| collected \| on_the_way \| decline \| confirm | `supabase/functions/_shared/messaging/inbound.ts` |
| InboundMediaKind | proof \| damage \| other | `supabase/functions/_shared/messaging/inbound.ts` |
| OPTOUT_KEYWORDS | "sair", "parar", "descadastrar", "nao quero mais", | `supabase/functions/_shared/messaging/inbound.ts` |
| BudgetLevel | ok \| warn \| exceeded | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| MessageRole | driver \| pickup_contact \| delivery_contact \| internal | `supabase/functions/_shared/messaging/router.ts` |
| MessageChannel | whatsapp \| sms \| email \| slack \| n8n | `supabase/functions/_shared/messaging/router.ts` |
| IMMEDIATE_FALLBACK_REASONS | "invalid_number", "instance_unavailable", "recipient_blocked", "channel_down", | `supabase/functions/_shared/messaging/router.ts` |
| RATE_LIMIT_EXEMPT_EVENTS | "DRIVER_ARRIVED_PICKUP", "DRIVER_ARRIVED_DELIVERY", | `supabase/functions/_shared/messaging/router.ts` |
| MULTI_CHANNEL_EVENTS | "ORDER_CANCELLED" | `supabase/functions/_shared/messaging/router.ts` |
| BUDGET_EXEMPT_EVENTS | "ORDER_CANCELLED" | `supabase/functions/_shared/messaging/router.ts` |
| MotivoAssinatura | sem_segredo \| sem_assinatura \| carimbo_invalido \| fora_da_janela \| assinatura_invalida | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| Dialeto | kit \| corpo | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| ModoAssinatura | estrito \| transicao | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| TIPOS_COM_CICLO | 'os.fechada', 'triagem.ok', 'gravacao.concluida' | `supabase/functions/_shared/promo-tarefas/chaveNegocio.ts` |
| KEYWORDS_SUPORTADAS | '$schema', '$id', 'title', 'description', 'type', 'required', 'properties', 'additionalProperties', 'items', 'minItems', 'enum', 'minLength', 'minimum', 'format', | `supabase/functions/_shared/promo-tarefas/contrato.ts` |
| FORMATOS_SUPORTADOS | 'uuid', 'date-time', 'date' | `supabase/functions/_shared/promo-tarefas/contrato.ts` |
| ModoEnvelope | v1 \| v2 \| transicao | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| ModoContrato | off \| avisar \| exigir | `supabase/functions/_shared/promo-tarefas/eventos.ts` |
| MOTIVOS_DE_CAMPO | 'obrigatorio', // ausente ou null 'tipo_invalido', // veio número onde se espera texto, lista onde se espera objeto... 'vazio', // texto vazio, lista vazia 'formato_invalido', // não é uuid, data, `dominio.fato`... 'valor_invalido', // fora da lista de valores aceitos 'nao_previsto', // campo que o … | `supabase/functions/_shared/promo-tarefas/validacao.ts` |
| DestinoDaAvaliacao | BLOQUEIO \| FILA_MANUAL \| NADA | `supabase/functions/evaluate-driver/fila.ts` |
| TOKEN_ADMIN_SCOPES | "tokens:write", "tokens:read" | `supabase/functions/geo-admin/rotation.ts` |
| ErrorOutcome | ok \| error \| skipped | `supabase/functions/geo-gateway/error-monitor.ts` |
| ProviderName | google \| mapbox | `supabase/functions/geo-gateway/providers/types.ts` |
| GeoFunction | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| isochrone \| optimization \| tilequery | `supabase/functions/geo-gateway/providers/types.ts` |
| CHANGE_DRIVER_REASONS | 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CHANGE', 'DRIVER_RUDE', 'DRIVER_ASKED_FOR_MORE_MONEY', | `supabase/functions/lalamove-api/index.ts` |
| GatewayTarget | unified \| uapi | `supabase/functions/lalamove-gateway/route.ts` |
| SilenceReason | fresh \| silent \| never | `supabase/functions/lalamove-token-refresh/integration-watchdog.ts` |
| SnapshotHealthReason | fresh \| stale \| empty | `supabase/functions/lalamove-token-refresh/snapshot-watchdog.ts` |
| CRITICAL_SNAPSHOT_RESOURCES | 'wallet_balance', 'wallet_flow_list', 'coupon_list_web', 'order_list_new', 'get_fleet', | `supabase/functions/lalamove-token-refresh/snapshot-watchdog.ts` |
| ACOES_NA_FILA | 'favorite-driver', 'block-driver', 'rate-driver', 'exchange-coupon', | `supabase/functions/lalamove-uapi/escritaUapi.ts` |
| DeliveryDecision | new \| legacy-retry \| duplicate | `supabase/functions/lalamove-webhook/index.ts` |
| LoginGuardAction | check \| record \| clear | `supabase/functions/login-guard/index.ts` |
| TipoDesafio | login \| registration | `supabase/functions/passkey-login/limite.ts` |
| FALLBACK_CHANNELS | "whatsapp", "email", "slack", "sms", "n8n" | `supabase/functions/send-notification/fallback-channels.ts` |
| RecipientRole | pickup_contact \| delivery_contact \| internal | `supabase/functions/send-notification/recipients.ts` |
| Canal | whatsapp \| email \| slack \| n8n \| zapp_grupo \| zapp | `supabase/functions/test-notification/resolveDestino.ts` |
| ErrorAction | fallback \| retry \| give_up \| alert | `supabase/functions/zapp-callback/payload.ts` |
| CALLBACK_EVENTS | "message.status", "message.inbound", "message.outbound_manual", "channel.status", "contact.optout", | `supabase/functions/zapp-callback/payload.ts` |
| PROVIDER_STATUSES | "queued", "sent", "delivered", "read", "failed", "uncertain", | `supabase/functions/zapp-callback/payload.ts` |

## F. Validações de entrada

### F.1 Schemas Zod

- **lalamoveWebhookV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { event: z.string().min(1, "event é obrigatório"), orderId: z.string().optional().nullable(), timestamp: z.string().optional().nullable(), data: z.unknown().optional(), }
  ```
- **evaluateDriverV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { driverId: z.string().min(1, "driverId é obrigatório"), orderId: z.string().uuid().optional().nullable(), triggeredBy: z.enum(["WEBHOOK", "MANUAL", "SYSTEM"]).default("WEBHOOK"), driverName: z.string().optional().nullable(), totalDeliveries: z.number().nonnegative().optional().nullable(), completedDeliveries: z.number().nonnegative().optional().nullable(), failedDeliveries: z.number().nonnegative().optional().nullable(), cancelledDeliveries: z.number().nonnegative().optional().nullable(), avgDelayMinutes: z.number().optional().nullable(), rating: z.number().min(0).max(5).optional().nullable(), }
  ```
- **sendNotificationV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { alert_id: z.string().min(1, "alert_id é obrigatório"), type: z.string().min(1, "type é obrigatório"), severity: z.enum(["INFO", "WARNING", "CRITICAL"]), title: z.string().min(1, "title é obrigatório"), message: z.string().min(1, "message é obrigatório"), order_id: z.string().optional().nullable(), driver_id: z.string().optional().nullable(), metadata: z.record(z.string(), z.unknown()).optional().nullable(), // Deduplication & escalation controls (multi-channel alerting) dedup_key: z.string().optional().nullable(), skip_dedup: z.boolean().optional().nullable(), is_escalation: z.boolean().optional().nullable(), }
  ```
- **newDeviceAlertV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { userId: z.string().min(1, "userId é obrigatório"), userEmail: z.string().email("userEmail inválido"), deviceFingerprint: z.string().min(1, "deviceFingerprint é obrigatório"), // Opcional: o IP real vem da requisicao na edge; o valor enviado e ignorado. ipAddress: z.string().optional(), userAgent: z.string().min(1, "userAgent é obrigatório"), browser: z.string().optional().nullable(), os: z.string().optional().nullable(), locationCity: z.string().optional().nullable(), locationCountry: z.string().optional().nullable(), }
  ```
- **passkeyLoginV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion):
  ```ts
  "action", [ // 1
  ```
- **passkeyRegisterV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("challenge") }), z.object({ action: z.literal("register"), credentialId: z.string().min(1, "credentialId e obrigatorio").max(1024), clientDataJSON: z.string().min(1).max(8192), attestationObject: z.string().min(1).max(16384), deviceType: z.string().max(64).optional(), friendlyName: z.string().max(200).optional(), transports: z.array(z.string().max(32)).max(8).optional(), }), ]
  ```
- **routeAnalyzerV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { action: z.enum([ "analyze-routes", "analyze-order", "analyze-drivers", "analyze-alerts", ]), message: z.string().max(1000).optional(), orderId: z.string().uuid().optional(), }
  ```
- **checkExternalApiV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { service: z.string().min(1, "service é obrigatório"), }
  ```
- **testNotificationV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { channel: z.enum(["whatsapp", "email", "slack", "n8n", "zapp_grupo", "zapp"]), alertType: z.string().min(1, "alertType é obrigatório"), recipients: z.array(z.string()).optional(), webhookUrl: z.string().url().optional(), }
  ```
- **geoPoint** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), }
  ```
- **geoProvider** (`src/contracts/schemas.generated.ts`, z.enum, encadeia optional):
  ```ts
  ["google", "mapbox"]
  ```
- **geoGatewayV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("provider-status"), provider: geoProvider }), z.object({ action: z.literal("count-map-load"), provider: z.enum(["google", "mapbox"]), }), z.object({ action: z.literal("autocomplete"), input: z.string().min(1).max(256), session_token: z.string().min(8).max(64).optional(), bias: geoBias, country: z.string().length(2).optional(), language: z.string().min(2).max(5).optional(), limit: z.number().int().min(1).max(10).optional(), // Etapa 22: troca o Search Box pelo Geocoding v6 `autocomplete=true`. mode: z.enum(["searchbox", "geocoding"]).optional(), provider: geoProvider, }), z.object({ action: z.literal("place-details"), // Os `mapbox_id` do Search Box/Geocoding v6 são base64url opacos e variam com o // tamanho do endereço: 70 chars em SP (rodovia/POI) …
  ```
- **cronWorkerBody** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { time: z.string().optional().nullable(), }
  ```
- **cspReportItem** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { type: z.string().trim().max(64).optional(), body: z.record(z.string(), z.unknown()).optional(), }
  ```
- **simulateReplayPoint** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { seq: z.number(), lat: z.number(), lng: z.number(), speed_kmh: z.number().optional(), heading: z.number().optional(), elapsed_s: z.number().optional(), }
  ```
- **simulateReplayFixture** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { name: z.string().min(1, "fixture.name é obrigatório"), vehicle_type: z.string().optional(), total_distance_m: z.number().optional(), points: z.array(simulateReplayPoint).min( 1, "fixture.points não pode ser vazio", ), }
  ```
- **externalCompaniesTable** (`src/contracts/schemas.generated.ts`, z.enum, encadeia default):
  ```ts
  [ "companies", "customers", "suppliers", "carriers", "contacts", "supplier_branches", "employees", ]
  ```
- **externalCompaniesV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("list"), table: externalCompaniesTable, search: z.string().optional().nullable(), limit: z.number().int().positive().max(200).default(50), offset: z.number().int().nonnegative().default(0), }), z.object({ action: z.literal("get"), table: externalCompaniesTable, id: z.union([ z.string().min(1, "id é obrigatório"), z.number().refine((n) => n !== 0, "id é obrigatório"), ]), }), z.object({ action: z.literal("search_address"), search: z.string().optional().nullable(), limit: z.number().int().positive().max(200).default(20), }), z.object({ action: z.literal("schema"), table: externalCompaniesTable, }), z.object({ action: z.literal("stats") }), ]
  ```
  - Regras cruzadas (refine): “id é obrigatório”
- **externalDbBridgeV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion):
  ```ts
  "operation", [ z.object({ operation: z.literal("select"), table: z.string().min(1, "table é obrigatório"), select: z.string().nullish(), filters: externalDbBridgeFilters.nullish(), order: z .object({ column: z.string().min(1, "order.column é obrigatório"), ascending: z.boolean().optional(), }) .nullish(), limit: z.number().int().nonnegative().nullish(), offset: z.number().int().nonnegative().nullish(), count_mode: z.enum(["exact", "planned", "estimated"]).nullish(), }), z.object({ operation: z.literal("insert"), table: z.string().min(1, "table é obrigatório"), body: z.union([externalDbBridgeRow, z.array(externalDbBridgeRow)]) .optional(), }), z.object({ operation: z.literal("update"), table: z.string().min(1, "table é obrigatório"), filters: externalDbBridgeRequiredFilters, body: externalD …
  ```
- **mcpQueryV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { operation: z.enum([ "connection_info", "list_tables", "list_columns", "list_views", "list_enums", "list_extensions", "list_indexes", "list_functions", "list_triggers", "list_policies", "constraints", "relationships", "sequences", "migrations", "db_stats", "active_queries", "slow_queries", "locks", "disk_usage", "table_bloat", "index_usage", "seq_scans", "duplicate_indexes", "column_stats", "pg_settings", ]), params: z .object({ schema: z.string().max(128).optional(), table: z.string().max(128).optional(), column: z.string().max(128).optional(), filter: z.string().max(128).optional(), // index.ts:104 usa Number(src.limit): string numérica é aceita e o clamp // 1..200 continua no handler. limit: z.union([z.number(), z.string()]).optional(), }) .optional() .nullable(), }
  ```
- **lalamoveGatewayV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { action: z .string() .trim() .min(1, "action é obrigatório") .max(64, "action deve ter no máximo 64 caracteres"), target: z.enum(["unified", "uapi"]).optional(), params: z.record(z.string(), z.string()).optional(), body: z.unknown().optional(), method: z.enum(["GET", "POST"]).optional(), }
  ```
- **llmWhV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { apiKey: z.string().optional(), timestamp: z.union([z.number(), z.string()]).optional().nullable(), signature: z.string().optional(), eventId: z.string().optional(), eventType: z.string().optional(), eventVersion: z.string().optional(), event: z.string().min(1, "event não pode ser vazio").optional(), orderId: z.string().optional().nullable(), data: z.unknown().optional(), }
  ```
- **jobWorkerPayload** (`src/contracts/schemas.generated.ts`, z.union):
  ```ts
  [ z.object({}).passthrough(), z.array(z.unknown()), z.string(), z.number(), z.boolean(), z.null(), ], // o invalid_union do zod viraria "Invalid input" no 422; a fila precisa do motivo legível. { error: () => "payload é obrigatório (qualquer valor JSON)", },
  ```
- **jobWorkerV1** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { // uuid de job_queue.id: exigido pelas rpc mark_job_completed/mark_job_failed (p_job_id uuid), // não pelo contrato — `.uuid()` aqui recusaria enfileiramento manual de teste. jobId: z.string().min(1, "jobId é obrigatório"), // Discriminador do switch; mantido aberto de propósito (ver nota acima). type: z.string().min(1, "type é obrigatório"), payload: jobWorkerPayload, // jsonb NOT NULL DEFAULT '{}' no banco; a edge nunca lê (única menção: index.ts:28). metadata: z.unknown().optional(), }
  ```
- **uapiId** (`src/contracts/schemas.generated.ts`, z.union):
  ```ts
  [z.string().min(1, "order_uuid é obrigatório"), z.number()], { error: () => "order_uuid é obrigatório" },
  ```
- **uapiCursor** (`src/contracts/schemas.generated.ts`, z.union, encadeia optional):
  ```ts
  [z.string(), z.number()]
  ```
- **uapiFid** (`src/contracts/schemas.generated.ts`, z.string):
  ```ts
  
  ```
- **lalamoveUapiV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion):
  ```ts
  "action", [ // ── sessão (exigem role admin no handler, :500/:544) ── z.object({ action: z.literal("set-token"), access_token: z.string().min(1, "access_token é obrigatório"), refresh_token: z.string().min(1, "refresh_token é obrigatório"), // colunas: user_fid text, ep_role integer, city_id integer // (20260315165451_...sql:7-9); o handler usa `||` (:520-522) e CITY_ID é // string (:13), então "21001" e 123456 funcionam hoje. user_fid: z.union([z.string(), z.number()]).optional().nullable(), ep_role: z.coerce.number().int().optional(), city_id: z.coerce.number().int().optional(), }), z.object({ action: z.literal("status") }), z.object({ action: z.literal("refresh-token") }), // ── pedidos ── z.object({ action: z.literal("list-orders"), limit: z.number().optional(), last_id: uapiCursor, or …
  ```
- **lalamoveApiAmount** (`src/contracts/schemas.generated.ts`, z.union):
  ```ts
  [z.string().min(1), z.number()]
  ```
- **lalamoveApiV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion, encadeia superRefine):
  ```ts
  "action", [ // Corpo ignorado pelo handler (index.ts:678-680, :1146-1149) → passthrough, // mesma convenção de cronWorkerBody (schemas.ts:283-288). z.object({ action: z.literal("cities") }).passthrough(), z.object({ action: z.literal("sync") }).passthrough(), // POST /v3/quotations — o case NÃO valida forma: o comentário em // index.ts:682-684 delega a validação à Lalamove (422 com o campo exato). // serviceType/stops ficam opcionais para não transformar erro upstream em 422 local. z.object({ action: z.literal("quotation"), serviceType: z.string().min(1, "serviceType é obrigatório").optional(), language: z.string().optional(), scheduleAt: z.string().optional(), isRouteOptimized: z.boolean().optional(), specialRequests: z.array(z.string()).optional(), stops: z .array( z .object({ address: z …
  ```
  - Regras cruzadas (refine): “orderId e amount são obrigatórios”
- **ipWhitelistFormSchema** (`src/lib/ipValidation.ts`, z.object, encadeia superRefine):
  ```ts
  { ip_address: z.string(), description: z.string().trim().min(1, 'Descri\u00e7\u00e3o obrigat\u00f3ria').max(255), cidr_range: z.string().optional(), }
  ```
  - Regras cruzadas (refine): “Faixa CIDR inv\u00e1lida. Use endere\u00e7o/prefixo, ex: 192.168.1.0/24”
- **loginSchema** (`src/pages/AuthPage.tsx`, z.object):
  ```ts
  { email: z.string().email('Email inválido'), password: z.string().min(1, 'Senha é obrigatória'), }
  ```
- **emailSchema** (`src/pages/ForgotPasswordPage.tsx`, z.string):
  ```ts
  
  ```
- **passwordSchema** (`src/pages/ResetPasswordPage.tsx`, z.string):
  ```ts
  
  ```
- **lalamoveWebhookV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { event: z.string().min(1, "event é obrigatório"), orderId: z.string().optional().nullable(), timestamp: z.string().optional().nullable(), data: z.unknown().optional(), }
  ```
- **evaluateDriverV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { driverId: z.string().min(1, "driverId é obrigatório"), orderId: z.string().uuid().optional().nullable(), triggeredBy: z.enum(["WEBHOOK", "MANUAL", "SYSTEM"]).default("WEBHOOK"), driverName: z.string().optional().nullable(), totalDeliveries: z.number().nonnegative().optional().nullable(), completedDeliveries: z.number().nonnegative().optional().nullable(), failedDeliveries: z.number().nonnegative().optional().nullable(), cancelledDeliveries: z.number().nonnegative().optional().nullable(), avgDelayMinutes: z.number().optional().nullable(), rating: z.number().min(0).max(5).optional().nullable(), }
  ```
- **sendNotificationV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { alert_id: z.string().min(1, "alert_id é obrigatório"), type: z.string().min(1, "type é obrigatório"), severity: z.enum(["INFO", "WARNING", "CRITICAL"]), title: z.string().min(1, "title é obrigatório"), message: z.string().min(1, "message é obrigatório"), order_id: z.string().optional().nullable(), driver_id: z.string().optional().nullable(), metadata: z.record(z.unknown()).optional().nullable(), // Deduplication & escalation controls (multi-channel alerting) dedup_key: z.string().optional().nullable(), skip_dedup: z.boolean().optional().nullable(), is_escalation: z.boolean().optional().nullable(), }
  ```
- **newDeviceAlertV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { userId: z.string().min(1, "userId é obrigatório"), userEmail: z.string().email("userEmail inválido"), deviceFingerprint: z.string().min(1, "deviceFingerprint é obrigatório"), // Opcional: o IP real vem da requisicao na edge; o valor enviado e ignorado. ipAddress: z.string().optional(), userAgent: z.string().min(1, "userAgent é obrigatório"), browser: z.string().optional().nullable(), os: z.string().optional().nullable(), locationCity: z.string().optional().nullable(), locationCountry: z.string().optional().nullable(), }
  ```
- **passkeyLoginV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion):
  ```ts
  "action", [ // 1
  ```
- **passkeyRegisterV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("challenge") }), z.object({ action: z.literal("register"), credentialId: z.string().min(1, "credentialId e obrigatorio").max(1024), clientDataJSON: z.string().min(1).max(8192), attestationObject: z.string().min(1).max(16384), deviceType: z.string().max(64).optional(), friendlyName: z.string().max(200).optional(), transports: z.array(z.string().max(32)).max(8).optional(), }), ]
  ```
- **routeAnalyzerV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { action: z.enum([ "analyze-routes", "analyze-order", "analyze-drivers", "analyze-alerts", ]), message: z.string().max(1000).optional(), orderId: z.string().uuid().optional(), }
  ```
- **checkExternalApiV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { service: z.string().min(1, "service é obrigatório"), }
  ```
- **testNotificationV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { channel: z.enum(["whatsapp", "email", "slack", "n8n", "zapp_grupo", "zapp"]), alertType: z.string().min(1, "alertType é obrigatório"), recipients: z.array(z.string()).optional(), webhookUrl: z.string().url().optional(), }
  ```
- **geoPoint** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { lat: z.number().min(-90).max(90), lng: z.number().min(-180).max(180), }
  ```
- **geoProvider** (`supabase/functions/_shared/schemas.ts`, z.enum, encadeia optional):
  ```ts
  ["google", "mapbox"]
  ```
- **geoGatewayV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("provider-status"), provider: geoProvider }), z.object({ action: z.literal("count-map-load"), provider: z.enum(["google", "mapbox"]), }), z.object({ action: z.literal("autocomplete"), input: z.string().min(1).max(256), session_token: z.string().min(8).max(64).optional(), bias: geoBias, country: z.string().length(2).optional(), language: z.string().min(2).max(5).optional(), limit: z.number().int().min(1).max(10).optional(), // Etapa 22: troca o Search Box pelo Geocoding v6 `autocomplete=true`. mode: z.enum(["searchbox", "geocoding"]).optional(), provider: geoProvider, }), z.object({ action: z.literal("place-details"), // Os `mapbox_id` do Search Box/Geocoding v6 são base64url opacos e variam com o // tamanho do endereço: 70 chars em SP (rodovia/POI) …
  ```
- **cronWorkerBody** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { time: z.string().optional().nullable(), }
  ```
- **cspReportItem** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { type: z.string().trim().max(64).optional(), body: z.record(z.unknown()).optional(), }
  ```
- **simulateReplayPoint** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { seq: z.number(), lat: z.number(), lng: z.number(), speed_kmh: z.number().optional(), heading: z.number().optional(), elapsed_s: z.number().optional(), }
  ```
- **simulateReplayFixture** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { name: z.string().min(1, "fixture.name é obrigatório"), vehicle_type: z.string().optional(), total_distance_m: z.number().optional(), points: z.array(simulateReplayPoint).min( 1, "fixture.points não pode ser vazio", ), }
  ```
- **externalCompaniesTable** (`supabase/functions/_shared/schemas.ts`, z.enum, encadeia default):
  ```ts
  [ "companies", "customers", "suppliers", "carriers", "contacts", "supplier_branches", "employees", ]
  ```
- **externalCompaniesV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("list"), table: externalCompaniesTable, search: z.string().optional().nullable(), limit: z.number().int().positive().max(200).default(50), offset: z.number().int().nonnegative().default(0), }), z.object({ action: z.literal("get"), table: externalCompaniesTable, id: z.union([ z.string().min(1, "id é obrigatório"), z.number().refine((n) => n !== 0, "id é obrigatório"), ]), }), z.object({ action: z.literal("search_address"), search: z.string().optional().nullable(), limit: z.number().int().positive().max(200).default(20), }), z.object({ action: z.literal("schema"), table: externalCompaniesTable, }), z.object({ action: z.literal("stats") }), ]
  ```
  - Regras cruzadas (refine): “id é obrigatório”
- **externalDbBridgeV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion):
  ```ts
  "operation", [ z.object({ operation: z.literal("select"), table: z.string().min(1, "table é obrigatório"), select: z.string().nullish(), filters: externalDbBridgeFilters.nullish(), order: z .object({ column: z.string().min(1, "order.column é obrigatório"), ascending: z.boolean().optional(), }) .nullish(), limit: z.number().int().nonnegative().nullish(), offset: z.number().int().nonnegative().nullish(), count_mode: z.enum(["exact", "planned", "estimated"]).nullish(), }), z.object({ operation: z.literal("insert"), table: z.string().min(1, "table é obrigatório"), body: z.union([externalDbBridgeRow, z.array(externalDbBridgeRow)]) .optional(), }), z.object({ operation: z.literal("update"), table: z.string().min(1, "table é obrigatório"), filters: externalDbBridgeRequiredFilters, body: externalD …
  ```
- **mcpQueryV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { operation: z.enum([ "connection_info", "list_tables", "list_columns", "list_views", "list_enums", "list_extensions", "list_indexes", "list_functions", "list_triggers", "list_policies", "constraints", "relationships", "sequences", "migrations", "db_stats", "active_queries", "slow_queries", "locks", "disk_usage", "table_bloat", "index_usage", "seq_scans", "duplicate_indexes", "column_stats", "pg_settings", ]), params: z .object({ schema: z.string().max(128).optional(), table: z.string().max(128).optional(), column: z.string().max(128).optional(), filter: z.string().max(128).optional(), // index.ts:104 usa Number(src.limit): string numérica é aceita e o clamp // 1..200 continua no handler. limit: z.union([z.number(), z.string()]).optional(), }) .optional() .nullable(), }
  ```
- **lalamoveGatewayV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { action: z .string() .trim() .min(1, "action é obrigatório") .max(64, "action deve ter no máximo 64 caracteres"), target: z.enum(["unified", "uapi"]).optional(), params: z.record(z.string()).optional(), body: z.unknown().optional(), method: z.enum(["GET", "POST"]).optional(), }
  ```
- **llmWhV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { apiKey: z.string().optional(), timestamp: z.union([z.number(), z.string()]).optional().nullable(), signature: z.string().optional(), eventId: z.string().optional(), eventType: z.string().optional(), eventVersion: z.string().optional(), event: z.string().min(1, "event não pode ser vazio").optional(), orderId: z.string().optional().nullable(), data: z.unknown().optional(), }
  ```
- **jobWorkerPayload** (`supabase/functions/_shared/schemas.ts`, z.union):
  ```ts
  [ z.object({}).passthrough(), z.array(z.unknown()), z.string(), z.number(), z.boolean(), z.null(), ], // o invalid_union do zod viraria "Invalid input" no 422; a fila precisa do motivo legível. { errorMap: () => ({ message: "payload é obrigatório (qualquer valor JSON)", }), },
  ```
- **jobWorkerV1** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { // uuid de job_queue.id: exigido pelas rpc mark_job_completed/mark_job_failed (p_job_id uuid), // não pelo contrato — `.uuid()` aqui recusaria enfileiramento manual de teste. jobId: z.string().min(1, "jobId é obrigatório"), // Discriminador do switch; mantido aberto de propósito (ver nota acima). type: z.string().min(1, "type é obrigatório"), payload: jobWorkerPayload, // jsonb NOT NULL DEFAULT '{}' no banco; a edge nunca lê (única menção: index.ts:28). metadata: z.unknown().optional(), }
  ```
- **uapiId** (`supabase/functions/_shared/schemas.ts`, z.union):
  ```ts
  [z.string().min(1, "order_uuid é obrigatório"), z.number()], { errorMap: () => ({ message: "order_uuid é obrigatório" }) },
  ```
- **uapiCursor** (`supabase/functions/_shared/schemas.ts`, z.union, encadeia optional):
  ```ts
  [z.string(), z.number()]
  ```
- **uapiFid** (`supabase/functions/_shared/schemas.ts`, z.string):
  ```ts
  
  ```
- **lalamoveUapiV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion):
  ```ts
  "action", [ // ── sessão (exigem role admin no handler, :500/:544) ── z.object({ action: z.literal("set-token"), access_token: z.string().min(1, "access_token é obrigatório"), refresh_token: z.string().min(1, "refresh_token é obrigatório"), // colunas: user_fid text, ep_role integer, city_id integer // (20260315165451_...sql:7-9); o handler usa `||` (:520-522) e CITY_ID é // string (:13), então "21001" e 123456 funcionam hoje. user_fid: z.union([z.string(), z.number()]).optional().nullable(), ep_role: z.coerce.number().int().optional(), city_id: z.coerce.number().int().optional(), }), z.object({ action: z.literal("status") }), z.object({ action: z.literal("refresh-token") }), // ── pedidos ── z.object({ action: z.literal("list-orders"), limit: z.number().optional(), last_id: uapiCursor, or …
  ```
- **lalamoveApiAmount** (`supabase/functions/_shared/schemas.ts`, z.union):
  ```ts
  [z.string().min(1), z.number()]
  ```
- **lalamoveApiV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion, encadeia superRefine):
  ```ts
  "action", [ // Corpo ignorado pelo handler (index.ts:678-680, :1146-1149) → passthrough, // mesma convenção de cronWorkerBody (schemas.ts:283-288). z.object({ action: z.literal("cities") }).passthrough(), z.object({ action: z.literal("sync") }).passthrough(), // POST /v3/quotations — o case NÃO valida forma: o comentário em // index.ts:682-684 delega a validação à Lalamove (422 com o campo exato). // serviceType/stops ficam opcionais para não transformar erro upstream em 422 local. z.object({ action: z.literal("quotation"), serviceType: z.string().min(1, "serviceType é obrigatório").optional(), language: z.string().optional(), scheduleAt: z.string().optional(), isRouteOptimized: z.boolean().optional(), specialRequests: z.array(z.string()).optional(), stops: z .array( z .object({ address: z …
  ```
  - Regras cruzadas (refine): “orderId e amount são obrigatórios”
- **Uuid** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.string):
  ```ts
  
  ```
- **PedidoListarSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.object):
  ```ts
  { acao: z.literal('listar'), responsavel_id: Uuid, desde_seq: z.unknown().transform((v) => (typeof v === 'number' && v >= 0 ? v : 0)), }
  ```
- **PedidoAtualizarSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.object):
  ```ts
  { acao: z.literal('atualizar'), tarefa_id: Uuid, autor_id: Uuid, versao: z.number().int(), patch: z.record(z.unknown()), }
  ```
- **PedidoApiSchema** (`supabase/functions/_shared/promo-tarefas/api.ts`, z.discriminatedUnion):
  ```ts
  'acao', [PedidoListarSchema, PedidoAtualizarSchema]
  ```
- **EnvelopeSchema** (`supabase/functions/_shared/promo-tarefas/eventos.ts`, z.object):
  ```ts
  { evento_id: z.string().min(1).regex(UUID), tipo: z.string().min(1).regex(TIPO), dados: z.unknown() .transform((v) => v ?? {}) .pipe(z.record(z.unknown())), ids: z.unknown() .transform((v) => v ?? {}) .pipe( z.record(z.string()).superRefine((ids, ctx) => { for (const chave of Object.keys(ids)) { if (!NOME_ID.test(chave)) ctx.addIssue({ code: z.ZodIssueCode.custom, message: chave, path: [chave] }); } }), ), ocorrido_em: z.unknown() .transform((v) => v ?? null) .pipe(z.string().refine((s) => !Number.isNaN(Date.parse(s))).nullable()), versao: z.unknown().transform((v) => (typeof v === 'number' ? v : 1)), origem: z.unknown().transform((v) => (typeof v === 'string' ? v : null)), correlacao_id: z.unknown().transform((v) => (typeof v === 'string' && v.trim() ? v.trim() : undefined)), }
  ```
- **CampoInvalidoSchema** (`supabase/functions/_shared/promo-tarefas/validacao.ts`, z.object):
  ```ts
  { campo: z.string().min(1), motivo: z.enum(MOTIVOS_DE_CAMPO), mensagem: z.string().min(1), }
  ```
- **ErroDeValidacaoSchema** (`supabase/functions/_shared/promo-tarefas/validacao.ts`, z.object, encadeia refine):
  ```ts
  { erro: z.string().regex(/^[a-z][a-z0-9_]*$/), codigo: z.string().regex(/^[a-z][a-z0-9_]*$/), mensagem: z.string().min(1), campos: z.array(CampoInvalidoSchema), }
  ```
  - Regras cruzadas (refine): “erro_e_codigo_diferentes”

### F.2 react-hook-form (register/rules)

_nenhum item encontrado_

### F.3 Restrições em inputs HTML (required/min/max/pattern)

| Campo | Restrições | Arquivo |
|---|---|---|
| `af-minimo` | min, type=number, min=0, min | `src/components/drivers/AdvancedFilters.tsx` |
| `af-maximo` | max, type=number, min=0, max | `src/components/drivers/AdvancedFilters.tsx` |
| `uapi-max-pages` | max, type=number, min=1, max=2000, max | `src/components/lalamove/UapiImportHistoricoCard.tsx` |
| `edit-phone` | disabled, readOnly | `src/pages/ContactsPage.tsx` |
| `email` | type=email | `src/pages/ForgotPasswordPage.tsx` |
| `job-prioridade` | type=number, min=1, max=10 | `src/pages/JobQueuePage.tsx` |
| `job-agendamento` | type=datetime-local | `src/pages/JobQueuePage.tsx` |
| `job-webhook` | type=url | `src/pages/JobQueuePage.tsx` |
| `def-approach-radius` | type=number, min=0 | `src/pages/MapsSettingsPage.tsx` |
| `def-approach-eta` | type=number, min=0 | `src/pages/MapsSettingsPage.tsx` |
| `def-arrived-radius` | type=number, min=0 | `src/pages/MapsSettingsPage.tsx` |
| `def-off-route` | type=number, min=0 | `src/pages/MapsSettingsPage.tsx` |
| `score_impact` | type=number | `src/pages/RiskRulesPage.dialogs.tsx` |
| `iso-latitude` | type=number, step=any | `src/pages/map-tools/IsochroneTab.tsx` |
| `iso-longitude` | type=number, step=any | `src/pages/map-tools/IsochroneTab.tsx` |
| `iso-minutos-virgula` | min, min | `src/pages/map-tools/IsochroneTab.tsx` |
| `simg-latitude` | type=number, step=any | `src/pages/map-tools/StaticImageTab.tsx` |
| `simg-longitude` | type=number, step=any | `src/pages/map-tools/StaticImageTab.tsx` |
| `simg-zoom` | type=number | `src/pages/map-tools/StaticImageTab.tsx` |
| `simg-largura-px` | type=number | `src/pages/map-tools/StaticImageTab.tsx` |
| `simg-altura-px` | type=number | `src/pages/map-tools/StaticImageTab.tsx` |
| `tq-latitude` | type=number, step=any | `src/pages/map-tools/TilequeryTab.tsx` |
| `tq-longitude` | type=number, step=any | `src/pages/map-tools/TilequeryTab.tsx` |
| `tq-raio-metros` | type=number | `src/pages/map-tools/TilequeryTab.tsx` |
| `tq-limite` | type=number | `src/pages/map-tools/TilequeryTab.tsx` |
| `sms-fallback` | type=number, min=0 | `src/pages/messagingSettings/ProvidersTab.tsx` |
| `budget` | type=number, min=0, step=0.01 | `src/pages/messagingSettings/ProvidersTab.tsx` |

## G. Fórmulas e derivações (como valores são calculados)

### G.1 Colunas calculadas no banco

_nenhum item encontrado_

### G.2 Views (consultas derivadas)

| View | SELECT |
|---|---|
| `job_queue_stats` | `SELECT type, status, COUNT(*) as count, AVG(EXTRACT(EPOCH FROM (COALESCE(completed_at, NOW()) - created_at))) as avg_duration_seconds, MAX(created_at) as last_created_at FROM job_queue WHERE created_at > NOW() - INTERVAL '24 hours' GROUP BY type, status` |
| `cron_job_run_history` | `SELECT jr.jobid, j.jobname, jr.runid, jr.job_pid, jr.database, jr.username, jr.command, jr.status, jr.return_message, jr.start_time, jr.end_time, EXTRACT(EPOCH FROM (jr.end_time - jr.start_time)) as duration_seconds FROM cron.job_run_details jr LEFT JOIN cron.job j ON j.jobid = jr.jobid ORDER BY jr. …` |
| `driver_stats_cache` | `SELECT d.id AS driver_id, d.name AS driver_name, d.lalamove_id AS lalamove_driver_id, d.phone, d.vehicle_plate, d.vehicle_type, d.status AS driver_status, d.risk_score, d.risk_level, COALESCE(d.total_deliveries, 0) AS total_deliveries, COALESCE(d.completed_deliveries, 0) AS completed_deliveries, COA …` |
| `delivery_hourly_stats_cache` | `SELECT DATE_TRUNC('hour', lo.created_at) as hour, COUNT(*) as total_orders, COUNT(*) FILTER (WHERE lo.status = 'COMPLETED') as delivered_count, COUNT(*) FILTER (WHERE lo.status = 'CANCELLED') as cancelled_count, COUNT(*) FILTER (WHERE lo.status = 'REJECTED') as failed_count, COALESCE(AVG(lo.delay_mi …` |
| `risk_level_distribution_cache` | `SELECT risk_level, COUNT(*) as driver_count, ROUND(COUNT(*)::NUMERIC / SUM(COUNT(*)) OVER () * 100, 2) as percentage, COALESCE(AVG(risk_score), 0) as avg_risk_score, MIN(risk_score) as min_risk_score, MAX(risk_score) as max_risk_score, NOW() as cached_at FROM drivers WHERE status != 'BLOCKED' GROUP …` |
| `cache_status` | `SELECT v.view_name, CASE WHEN lr.refresh_completed_at IS NULL THEN public.cache_view_count(v.view_name) ELSE lr.row_count END AS row_count, lr.refresh_completed_at AS last_refresh, lr.refresh_duration_ms, (lr.refresh_completed_at IS NULL OR lr.refresh_completed_at < now() - interval '1 hour') AS is_ …` |
| `orders_operator_view` | `SELECT o.id, o.lalamove_id, o.status, o.pickup_address, o.delivery_address, o.customer_phone, o.customer_name, o.vehicle_type, o.total_cost, o.currency, o.scheduled_at, o.estimated_delivery, o.actual_delivery, o.driver_id, o.is_urgent, o.outcome, o.delay_minutes, o.duration_minutes, o.distance_meter …` |
| `drivers_safe_view` | `SELECT d.id, d.name, d.vehicle_type, d.status, d.rating, d.risk_score, d.risk_level, d.total_deliveries, d.completed_deliveries, d.failed_deliveries, d.cancelled_deliveries, d.success_rate, d.failure_rate, d.avg_delay_minutes, d.lalamove_id, d.vehicle_plate, d.photo_url, d.blacklisted, d.blacklist_r …` |
| `orders_safe_view` | `SELECT o.id, o.lalamove_id, o.status, o.vehicle_type, o.customer_name, o.customer_phone, o.pickup_address, o.delivery_address, o.total_cost, o.currency, o.scheduled_at, o.estimated_delivery, o.actual_delivery, o.driver_id, o.share_link, o.tags, o.metadata, o.internal_notes, o.internal_order_id, o.in …` |
| `geo_usage_month` | `SELECT provider, function, sku, SUM(count) AS count, SUM(est_cost_usd) AS est_cost_usd FROM public.geo_usage WHERE day >= date_trunc('month', CURRENT_DATE)::date GROUP BY provider, function, sku` |
| `vw_cadastros_externos` | `SELECT e.id, e.nome AS name, e.nome_fantasia AS trading_name, e.razao_social, e.cnpj, e.website, e.ramo_atividade, e.status, array_remove(ARRAY[ CASE WHEN e.is_customer THEN 'customer' END, CASE WHEN e.is_supplier THEN 'supplier' END, CASE WHEN e.is_carrier THEN 'carrier' END ], NULL) AS papeis, c.n …` |
| `vw_colaboradores` | `SELECT c.id, c.nome, c.nome_social, COALESCE(c.nome_social, c.nome) AS nome_exibicao, c.email, c.telefone, c.celular, c.cargo, c.departamento, c.cbo, c.data_admissao, c.data_demissao, c.status, c.foto_url, c.sincronizado_em FROM public.ext_colaboradores c` |
| `evento_fila_saude` | `select d.nome as destino, d.ativo, count(*) filter (where e.status = 'pendente') as pendentes, count(*) filter (where e.status in ('erro', 'enviando') and e.ultimo_erro is not null) as com_erro, count(*) filter (where e.status = 'morto') as mortos, (select count(*) from public.evento_publicacao_falh …` |
| `evento_fila_motivos` | `select 'sem_destino'::text as motivo, null::text as destino, count(*)::bigint as quantidade, min(f.criado_em) as mais_antiga from public.evento_publicacao_falha f where f.motivo = 'sem_destino' and f.republicado_em is null group by 1 union all select 'entrega_morta', e.destino, count(*), min(e.proxi …` |
| `evento_rota_saude` | `select d.nome as destino, d.ativo, case when not d.ativo then 'desligado' when t.status is null then 'sem_teste' when t.status = 'entregue' then 'ok' when t.status in ('pendente', 'enviando') and t.ultimo_erro is null then 'aguardando' else 'falhando' end as situacao, t.pedido_em as ultimo_teste_em, …` |
| `evento_rota_entrada` | `select i.origem, max(i.recebido_em) as ultimo_teste_recebido_em, count(*)::bigint as testes_recebidos from public.evento_inbox i where i.tipo = 'kit.rota.teste' group by i.origem` |
| `evento_inbox_sem_tratador` | `select i.tipo, i.origem, count(*)::bigint as quantidade, min(i.recebido_em) as mais_antigo, max(i.recebido_em) as mais_recente from public.evento_inbox i where i.processado_em is null and (i.motivo = 'sem_tratador' or exists (select 1 from public.evento_inbox_erros x where x.evento_id = i.evento_id …` |
| `lalamove_stops_operator_view` | `SELECT s.id, s.order_id, s.stop_index, s.stop_id, s.address, s.latitude, s.longitude, s.contact_name, s.contact_phone, s.remarks, s.arrived_at, s.completed_at, s.created_at, s.pod_status, s.pod_image_url, s.pod_delivered_at, s.place_id, s.address_components, s.geocode_precision, s.geocode_match_conf …` |
| `notification_messages_operator_view` | `SELECT m.id, m.alert_id, m.order_id, m.driver_id, m.stop_id, m.event, m.role, m.direction, m.channel, m.provider, m.recipient_phone, m.client_message_id, m.provider_message_id, m.template_key, m.template_version, m.body_preview, m.status, m.error_code, m.attempt, m.fallback_of, m.cost_cents, m.segme …` |
| `alerts_sent_operator_view` | `SELECT s.id, s.alert_id, s.channel, CASE WHEN s.recipient IS NULL THEN NULL WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.recipient ELSE '***RESTRITO***'::text END AS recipient, s.status, s.sent_at, CASE WHEN s.error_message IS NULL THEN NULL WHEN h …` |
| `promo_corridas_a_vincular` | `select c.loggi_corrida_id, c.tipo, c.valor_maximo, c.pedida_em, c.criada_por, c.ultimo_erro, case when c.lalamove_order_id is null then 'sem_pedido_lalamove' else 'vinculada' end as situacao from public.promo_corrida_do_loggi c where c.lalamove_order_id is null and (public.has_role(auth.uid(), 'admi …` |
| `vw_chaves_sem_dono` | `select tabela, entidade, coluna, dono, sem_chave, total, case when total = 0 then 0::numeric else round(100.0 * sem_chave / total, 2) end as pct_sem_chave from public.chaves_sem_dono()` |
| `tarefa_inbox_sem_tratador` | `select i.tipo, i.origem, count(*)::bigint as quantidade, min(i.recebido_em) as mais_antigo, max(i.recebido_em) as mais_recente from public.tarefa_inbox i where i.processado_em is null and i.resultado->>'sem_tratador' = 'true' group by i.tipo, i.origem` |
| `vault.decrypted_secrets` | `SELECT id, name, description, secret, created_at, updated_at, secret AS decrypted_secret FROM vault.secrets` |
| `alert_configurations_operator_view` | `SELECT c.* FROM public.alert_configurations c WHERE public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'viewer'::public.app_role)` |

### G.3 Funções de cálculo/decisão no código

- **shouldBypassRequest(request, url)** — `public/sw.js`
  ```
  if (request.method !== 'GET') return true; return ( url.pathname === '/auth' || url.pathname.startsWith('/auth/') || url.pathname.startsWith('/~oauth') || url.pathname.startsWith('/api/auth') || url.pathname.includes('/auth/v1/') || url.searchParams.has('__lovable_token') || request.headers.has('authorization') );
  ```
- **calculatePasswordStrength(password: string)** — `src/components/auth/PasswordStrengthIndicator.tsx`
  ```
  let strength = 0; if (password.length >= 8) strength += 25; if (password.length >= 12) strength += 10; if (/[A-Z]/.test(password)) strength += 20; if (/[a-z]/.test(password)) strength += 15; if (/[0-9]/.test(password)) strength += 15; if (/[^A-Za-z0-9]/.test(password)) strength += 15; return Math.min(strength, 100);
  ```
- **calculateTrend(data: number[])** — `src/components/dashboard/DashboardHeroSection.tsx`
  ```
  direction: 'up' | 'down' | 'neutral'; percentage: number
  ```
- **applyPosition(p: LatLngLiteral)** — `src/components/map/GoogleMapsCanvas.tsx`
  ```
  if (upd.setPosition) upd.setPosition(p); else upd.position = p;
  ```
- **valid(lat?: number | null, lng?: number | null)** — `src/components/map/OrderTrackingMap.tsx`
  ```
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);
  ```
- **apply()** — `src/components/map/OrderTrackingMap.tsx`
  ```
  const m = map.current; if (!m || !ready.current) return; const set = (id: string, data: GeoJSON.FeatureCollection) => { const src = m.getSource(id) as mapboxgl.GeoJSONSource | undefined; src?.setData(data); }; set('pickup-point', valid(pickup?.lat, pickup?.lng) ? pointFeature(pickup!.lng!, pickup!.lat!, '#22c55e') : EMPTY); set('delivery-point', valid(delivery?.lat, delivery?.lng) ? pointFeature(delivery!.lng!, delivery!.lat!, '#f97316') : EMPTY); set('driver-point', driver && valid(driver.lat, …
  ```
- **applyGoogle()** — `src/components/map/OrderTrackingMap.tsx`
  ```
  const m = googleMap.current; if (!m) return; const g = window.google as unknown as { maps: GoogleMapsNamespace }; const path = toGooglePath(expectedRoute); if (googleRoute.current) { googleRoute.current.setPath(path); } else if (path.length > 1) { googleRoute.current = new g.maps.Polyline({ path, map: m, strokeColor: '#38bdf8', strokeWeight: 4, strokeOpacity: 0.9, }); } const wanted = [ { lat: pickup?.lat ?? null, lng: pickup?.lng ?? null, color: '#22c55e' }, { lat: delivery?.lat ?? null, lng: d …
  ```
- **apply()** — `src/components/map/OrderTrackingMap.tsx`
  ```
  applyRasterOverlay(m, rasterProvider);
  ```
- **applyRasterOverlay(map: mapboxgl.Map, provider: RasterProvider, onTileError?: ()** — `src/components/map/mapLayers.ts`
  ```
  void,
  ```
- **aplicarDados(linhas: TrackingData[])** — `src/components/map/hooks/useTrackingData.ts`
  ```
  allDataRef.current = linhas; setAllTrackingData(linhas); setTrackingData(filtrar(linhas, vehicleFilter, statusFilter));
  ```
- **aplicarEvento(payload: TrackingEventPayload)** — `src/components/map/hooks/useTrackingData.ts`
  ```
  const linha = payload.new ?? undefined; const id = linha?.id ?? payload.old?.id; if (!id) return; if (payload.eventType === 'DELETE' || linha?.tracking_status === 'INACTIVE') { aplicarDados(allDataRef.current.filter(t => t.id !== id)); return; } if (!linha) return; const mesclado = allDataRef.current.map(t => t.id === id ? { ...t, ...(linha as TrackingData), driver: t.driver, order: t.order } : t, ); aplicarDados(mesclado);
  ```
- **aplicarLista(linhas: ActiveDelivery[])** — `src/components/map/hooks/useTrackingData.ts`
  ```
  // Descarta respostas que chegam depois do unmount / troca de filtro. if (cancelled) return; aplicarDados(linhas as unknown as TrackingData[]);
  ```
- **apply()** — `src/components/map/liveMap/useMapLayers.ts`
  ```
  const mapInstance = mapRef.current; if (!mapInstance) return; setRasterTileFailed(false); applyRasterOverlay(mapInstance, rasterProvider, () => setRasterTileFailed(true));
  ```
- **apply()** — `src/components/map/liveMap/useMapSelection.ts`
  ```
  if (mapRef.current) setExpectedRoute(mapRef.current, points);
  ```
- **apply()** — `src/components/map/liveMap/useMapSelection.ts`
  ```
  if (mapRef.current) setDriverTrail(mapRef.current, trail);
  ```
- **applyColumn(column: string | null)** — `src/components/orders/ImportCSVDialog.tsx`
  ```
  setIdColumn(column); if (!column) { setOrderIds([]); return 0; } const { ids, totalBeforeLimit, dropped } = extractOrderIds(rows, column); setCancelled(false); setOrderIds(ids); if (dropped > 0) { toast.warning(`Arquivo tem ${totalBeforeLimit} IDs; serao importados os primeiros ${CSV_MAX_ROWS}.`, { description: 'Divida o CSV para importar o restante.', }); } return ids.length;
  ```
- **validarArquivo(arquivo: { name: string; type: string; size: number })** — `src/components/orders/csvImport.ts`
  ```
  if (arquivo.size > CSV_MAX_BYTES) return 'grande'; const ehCsv = /\.csv$/i.test(arquivo.name); const tipoOk = !arquivo.type || (CSV_MIME_TIPOS as readonly string[]).includes(arquivo.type); return ehCsv && tipoOk ? null : 'tipo';
  ```
- **applyContact(which: 'sender' | 'recipient', contact: Contact)** — `src/components/orders/newOrder/useNewOrderForm.ts`
  ```
  // Reaproveita telefone já validado (E.164) mascarado para o input BR. const localDigits = contact.phone_e164.replace(/^\+55/, ''); const maskedPhone = maskBrazilianPhone(localDigits); if (which === 'sender') { setForm(prev => ({ ...prev, senderName: contact.name, senderPhone: maskedPhone, ...(contact.address ? { pickupAddress: contact.address } : {}), })); // O endereco do contato nao traz coordenada: manter a do autocomplete // anterior faria a cotacao e o pedido saírem no ponto do endereco an …
  ```
- **aplicarPrecoRecotado(body: Record<string, unknown>)** — `src/components/orders/newOrder/useOrderSubmission.ts`
  ```
  const novo: QuotationResult = { quotationId: String(body.quotationId ?? ''), stopIds: Array.isArray(body.stopIds) ? (body.stopIds as string[]) : [], totalFee: String(body.totalFee ?? '0'), totalFeeCurrency: typeof body.totalFeeCurrency === 'string' ? body.totalFeeCurrency : 'BRL', expiresAt: typeof body.expiresAt === 'string' ? body.expiresAt : '', }; setQuotation(novo); setPriceChange({ from: String(body.previousTotal ?? '0'), to: novo.totalFee }); setStep('quoted'); toast.warning('O preço da c …
  ```
- **podeAbrir(path: string)** — `src/components/ui/smart-breadcrumbs.tsx`
  ```
  
  ```
- **modoValido(valor: unknown)** — `src/hooks/themeSettings.ts`
  ```
  return typeof valor === 'string' && (THEME_MODES as string[]).includes(valor) ? (valor as ThemeMode) : null;
  ```
- **calcChangePercent(curr: number, prev: number)** — `src/hooks/useAnalyticsData.ts`
  ```
  return prev === 0 ? (curr > 0 ? 100 : 0) : Math.round(((curr - prev) / prev) * 100);
  ```
- **invalidateAll()** — `src/hooks/useApprovalActions.ts`
  ```
  queryClient.invalidateQueries({ queryKey: qk.pendingApprovals.all() }); queryClient.invalidateQueries({ queryKey: qk.approvalHistory.all() }); queryClient.invalidateQueries({ queryKey: qk.approvalStats.all() }); queryClient.invalidateQueries({ queryKey: qk.dashboardStats.all() }); queryClient.invalidateQueries({ queryKey: qk.drivers.all() });
  ```
- **round1(n: number)** — `src/hooks/useContractVersionUsage.ts`
  ```
  return Math.round(n * 10) / 10;
  ```
- **generateFingerprint()** — `src/hooks/useDeviceDetection.ts`
  ```
  const canvas = document.createElement('canvas'); const ctx = canvas.getContext('2d'); if (ctx) { ctx.textBaseline = 'top'; ctx.font = '14px Arial'; ctx.fillText('fingerprint', 2, 2); } const components = [ navigator.userAgent, navigator.language, screen.width + 'x' + screen.height, screen.colorDepth, new Date().getTimezoneOffset(), navigator.hardwareConcurrency || 'unknown', canvas.toDataURL(), ]; // Simple hash function const str = components.join('|'); let hash = 0; for (let i = 0; i < str.len …
  ```
- **invalidarMotorista(queryClient: ReturnType<typeof useQueryClient>, id: string)** — `src/hooks/useDrivers.ts`
  ```
  queryClient.invalidateQueries({ queryKey: qk.drivers.all() }); queryClient.invalidateQueries({ queryKey: ['driver', id] });
  ```
- **recalculateDriverRiskScore(driverId: string)** — `src/hooks/useIncidents.ts`
  ```
  try { const { error } = await supabase.functions.invoke('evaluate-driver', { body: { driverId, triggeredBy: 'MANUAL' }, }); if (error) { logger.error('Error recalculating driver risk via evaluate-driver:', error); } } catch (err) { logger.error('Unexpected error recalculating driver risk:', err); }
  ```
- **calcularMetricas({ mensagens, badges, truncado = false, }: { mensagens: MensagemParaMetrica[]; badges: BadgeParaMetrica[]; truncado?: boo)** — `src/hooks/useMessagingMetrics.ts`
  ```
  const saida = mensagens.filter((m) => m.direction === 'outbound'); const tentativas = saida.filter((m) => STATUS_TERMINAIS.includes(m.status)); const entregues = tentativas.filter((m) => m.status === 'delivered' || m.status === 'read'); const tempos = entregues .map((m) => minutosEntre(m.sent_at, m.delivered_at, OUTLIER_DE_ENTREGA_MS)) .filter((v): v is number => v !== null); const fallbackSms = saida.filter((m) => m.channel === 'sms' && m.fallback_of !== null); const avisados = new Set(saida.ma …
  ```
- **variaveisDoPedido(row: LinhaPedido | null, stops: StopParaPrevia[] = [],)** — `src/hooks/useMessagingOrderVariables.ts`
  ```
  const variaveis: VariaveisDePrevia = {}; if (!row) return variaveis; const put = (key: string, value: string | number | null | undefined) => { if (value === null || value === undefined || value === '') return; variaveis[key] = value; }; put('order_number', texto(row.lalamove_id)); put('pickup_address', texto(row.pickup_address)); put('delivery_address', texto(row.delivery_address)); put('pickup_contact', contato(row.pickup_contact_name, row.pickup_contact_phone)); put('delivery_contact', contato …
  ```
- **canAccess(module: string, action: string)** — `src/hooks/usePermissions.ts`
  ```
  if (!userPermissions) return false; return userPermissions.some(p => p.module === module && p.action === action);
  ```
- **generatePredictions(data: AnalysisData)** — `src/hooks/usePredictiveAnalysis.ts`
  ```
  const alerts: PredictiveAlert[] = []; if (data.driversAtRisk > 3) { alerts.push({ id: "pred-driver-risk", type: "driver_risk", title: "Alto Risco de Problemas com Motoristas", description: `${data.driversAtRisk} motoristas estão em categorias de risco elevado.`, nivel: nivelPorContagem(data.driversAtRisk, 4, 10, data.driversAtRisk > 10), impact: data.driversAtRisk > 10 ? "critical" : "high", timeframe: "Próximas 24h", recommendation: "Revise os motoristas de alto risco e considere suspensões pre …
  ```
- **calcularJanela(timeFilter: TelemetryTimeFilter, customDateFrom?: Date, customDateTo?: Date,)** — `src/hooks/useQueryTelemetry.ts`
  ```
  from: string; to: string
  ```
- **shouldDisableAppServiceWorker()** — `src/hooks/useServiceWorker.ts`
  ```
  if (!('serviceWorker' in navigator)) return true; if (!import.meta.env.PROD) return true; const { hostname, search } = window.location; const isEmbeddedPreview = window.self !== window.top; // Etapa 105: a lista de hosts de preview vive em `src/lib/previewHosts.ts` e é a // mesma injetada no `sw.js` no build — antes eram duas cópias que divergiam. return ( search.includes('__lovable_[REDACTED]sw=off') || isEmbeddedPreview || isPreviewHost(hostname) );
  ```
- **podeTransicionar()** — `src/hooks/useTransicaoDeRota.ts`
  ```
  return ( typeof document !== 'undefined' && typeof document.startViewTransition === 'function' && deveAnimarTrocaDeRota() );
  ```
- **round(v: number, casas = 1)** — `src/hooks/advancedReports/fetchPerformance.ts`
  ```
  const f = 10 ** casas; return Math.round(v * f) / f;
  ```
- **valorDe(r: OrderRow)** — `src/hooks/advancedReports/resumos.ts`
  ```
  (typeof r.total_cost === 'number' && r.total_cost > 0 ? r.total_cost : null);
  ```
- **round(n: number, d = 0)** — `src/hooks/advancedReports/tipos.ts`
  ```
  const f = 10 ** d; return Math.round(n * f) / f;
  ```
- **round1(v: number)** — `src/hooks/advancedReports/usePerformanceAgregada.ts`
  ```
  Math.round(v * 10) / 10;
  ```
- **validateNumberInRange(input: string, range: { min: number; max: number }, label: string, unit: string,)** — `src/lib/approach.ts`
  ```
  const raw = input.trim(); if (!raw) return { valid: true, value: null }; if (!/^\d+$/.test(raw)) return { valid: false, error: `${label} deve ser um numero inteiro em ${unit}` }; const value = Number(raw); if (value < range.min || value > range.max) { return { valid: false, error: `${label} deve ficar entre ${range.min} e ${range.max} ${unit}` }; } return { valid: true, value };
  ```
- **validateApproachRadius(input: string)** — `src/lib/approach.ts`
  ```
  return validateNumberInRange(input, APPROACH_RADIUS_RANGE, 'Raio de aproximacao', 'metros');
  ```
- **validateApproachEta(input: string)** — `src/lib/approach.ts`
  ```
  return validateNumberInRange(input, APPROACH_ETA_RANGE, 'ETA de aproximacao', 'minutos');
  ```
- **validateCep(raw: string)** — `src/lib/cep.ts`
  ```
  const digits = sanitizeCep(raw); const masked = maskCep(digits); if (digits.length === 0) { return { valid: false, digits, masked, error: 'CEP obrigatório' }; } if (!CEP_DIGITS.test(digits)) { return { valid: false, digits, masked, error: 'CEP deve conter 8 dígitos' }; } if (SEQUENTIAL_CEP.test(digits)) { return { valid: false, digits, masked, error: 'CEP inválido' }; } return { valid: true, digits, masked, error: '' };
  ```
- **formatCurrency(value: number | null | undefined, currency?: string | null)** — `src/lib/format.ts`
  ```
  const amount = Number(value ?? 0); return new Intl.NumberFormat(LOCALE, { style: 'currency', currency: (currency || FALLBACK_CURRENCY).toUpperCase(), }).format(Number.isFinite(amount) ? amount : 0);
  ```
- **validateIpOrCidr(raw: string)** — `src/lib/ipValidation.ts`
  ```
  const value = (raw ?? '').trim(); if (!value) return { ok: false, error: EMPTY_ERROR }; const slash = value.indexOf('/'); if (slash !== -1) { const address = value.slice(0, slash); const prefix = value.slice(slash + 1); if (!/^\d{1,3}$/.test(prefix)) return { ok: false, error: FORMAT_ERROR }; const prefixNumber = Number(prefix); const maxPrefix = isValidIpv4(address) ? 32 : isValidIpv6(address) ? 128 : -1; if (maxPrefix === -1 || prefixNumber > maxPrefix) return { ok: false, error: FORMAT_ERROR …
  ```
- **applyLalamoveHealth(status?: string | null, message?: string | null)** — `src/lib/lalamove-config.ts`
  ```
  const texto = (message ?? '').toLowerCase(); const falaDeCredencial = texto.includes('credencia') || texto.includes('credential') || texto.includes('not configured') || texto.includes('nao configurad') || texto.includes('não configurad'); setLalamoveCredentialMissing( (status === 'down' || status === 'degraded') && falaDeCredencial, );
  ```
- **validateSpecialRequest(code: string, serviceType: LalamoveServiceType, city?: LalamoveCityCode,)** — `src/lib/lalamoveCatalog.ts`
  ```
  if (!SPECIAL_REQUESTS_BY_SERVICE[serviceType].includes(code)) { return `"${code}" não é aceito pelo serviço ${serviceType}.`; } const cities = SPECIAL_REQUEST_CITY_RESTRICTIONS[code]; if (city && cities && !cities.includes(city)) { return `"${code}" está disponível apenas em ${cities.join(', ')}.`; } return null;
  ```
- **filterValidSpecialRequests(specialRequests: readonly string[], serviceType: LalamoveServiceType, city: LalamoveCityCode,)** — `src/lib/lalamoveCatalog.ts`
  ```
  return specialRequests.filter(code => validateSpecialRequest(code, serviceType, city) === null);
  ```
- **shouldApplyStatusTransition(current: string, incoming: string)** — `src/lib/lalamoveGuards.ts`
  ```
  if (current === incoming) return false; if (isTerminalStatus(current)) return false; const currentRank = ORDER_STATUS_RANK[current as LalamoveOrderStatus]; const incomingRank = ORDER_STATUS_RANK[incoming as LalamoveOrderStatus]; if (currentRank === undefined || incomingRank === undefined) return true; return incomingRank > currentRank;
  ```
- **validatePriorityFee(raw: string, currentFee = 0)** — `src/lib/lalamoveOrderEdit.ts`
  ```
  const normalized = raw.replace(',', '.').trim(); const amount = Number.parseFloat(normalized); if (!normalized || !Number.isFinite(amount)) { return { valid: false, amount: null, error: 'Informe um valor numérico para o bônus.' }; } if (amount <= 0) { return { valid: false, amount: null, error: 'O bônus deve ser maior que zero.' }; } if (amount <= currentFee) { return { valid: false, amount: null, error: `O bônus só pode ser aumentado. Valor atual: ${formatCurrency(currentFee)}.`, }; } if (amoun …
  ```
- **validateEditOrderStops(current: EditableStop[], edited: EditableStop[],)** — `src/lib/lalamoveOrderEdit.ts`
  ```
  const changedIndexes: number[] = []; for (const stop of edited) { const original = current.find((s) => s.stopIndex === stop.stopIndex); if (!original) continue; if ( stop.address !== original.address || stop.contactName !== original.contactName || stop.contactPhone !== original.contactPhone || stop.remarks !== original.remarks ) { changedIndexes.push(stop.stopIndex); } if (stop.address.trim().length < STOP_ADDRESS_MIN) { return { valid: false, error: `Parada ${stop.stopIndex + 1}: informe o ende …
  ```
- **rankOf(status: LalamoveOrderStatus | null)** — `src/lib/lalamoveTimeline.ts`
  ```
  return status === null ? -1 : ORDER_STATUS_RANK[status];
  ```
- **validateSpecialRequests(vehicleType: string, requests: readonly string[],)** — `src/lib/lalamoveValidation.ts`
  ```
  const allowed = SPECIAL_REQUESTS_BY_VEHICLE[vehicleType]; if (!allowed) { return { valid: false, allowed: [], invalid: [...requests], duplicates: [], error: `Tipo de veículo desconhecido: ${vehicleType}`, }; } const seen = new Set<string>(); const duplicates: string[] = []; const invalid: string[] = []; for (const r of requests) { if (seen.has(r)) { duplicates.push(r); continue; } seen.add(r); if (!allowed.includes(r)) invalid.push(r); } if (invalid.length > 0) { return { valid: false, allowed, …
  ```
- **computeOnTimeRate(orders: readonly OnTimeOrder[])** — `src/lib/onTimeRate.ts`
  ```
  return onTimeRate(orders).rate;
  ```
- **validateBrazilianPhone(input: string)** — `src/lib/phone.ts`
  ```
  const raw = (input ?? '').trim(); if (!raw) { return { valid: false, error: 'Telefone é obrigatório', e164: null }; } // Extrai apenas dígitos, preservando o + inicial se existir. const digits = raw.replace(/\D/g, ''); if (digits.length === 0) { return { valid: false, error: 'Formato inválido — informe apenas números', e164: null }; } // Normaliza para dígitos nacionais brasileiros (sem o 55). let national = digits; if (digits.startsWith('55') && digits.length >= 12) { national = digits.slice(2) …
  ```
- **valido(dado: unknown, agora: number)** — `src/lib/rascunhoPedido.ts`
  ```
  if (!dado || typeof dado !== 'object') return false; const r = dado as Partial<RascunhoPedido>; if (r.versao !== VERSAO_RASCUNHO) return false; if (typeof r.salvoEm !== 'number' || !Number.isFinite(r.salvoEm)) return false; if (agora - r.salvoEm > TTL_RASCUNHO_MS) return false; return !!r.form && typeof r.form === 'object';
  ```
- **validateUserId(value: string, knownUserIds?: string[] | null)** — `src/lib/roleAssignment.ts`
  ```
  const limpo = String(value ?? '').trim(); if (!limpo) return 'Informe o ID do usuario.'; if (!isValidUserId(limpo)) return 'O ID precisa ser um UUID (8-4-4-4-12 caracteres).'; if (knownUserIds && knownUserIds.length > 0) { const alvo = limpo.toLowerCase(); const conhecido = knownUserIds.some((id) => String(id).toLowerCase() === alvo); if (!conhecido) return 'Nenhum usuario com esse ID. Escolha um da lista.'; } return null;
  ```
- **validateUserIdentifier(value: string, knownUserIds?: string[] | null)** — `src/lib/roleAssignment.ts`
  ```
  const limpo = String(value ?? '').trim(); if (!limpo) return 'Informe o ID ou o e-mail do usuario.'; if (isEmail(limpo)) return null; return validateUserId(limpo, knownUserIds);
  ```
- **validarAtalhos(entries: readonly ShortcutEntry[] = SHORTCUTS)** — `src/lib/shortcuts.ts`
  ```
  const problemas: string[] = []; const ids = new Set<string>(); const combos = new Map<string, string>(); for (const entry of entries) { const faltas = problemasDaEntrada(entry); if (faltas.length > 0) { problemas.push(`${entry.id}: ${faltas.join(", ")}`); continue; } if (ids.has(entry.id)) problemas.push(`atalho duplicado por id: ${entry.id}`); ids.add(entry.id); // `keys` e a sequencia do atalho: `["G","D"]` e o chord G+D e `["Ctrl+K"]` // e a combinacao Ctrl+K. Compara sem caixa, espaco e orde …
  ```
- **aplicarPreferenciasNoNavegador(preferencias: UserPreferences, storage: Pick<Storage, 'setItem'> = localStorage,)** — `src/lib/userPreferences.ts`
  ```
  if (preferencias.theme) salvarThemeState(preferencias.theme, storage); if (preferencias.accessibility) { storage.setItem('accessibility_settings', JSON.stringify(preferencias.accessibility)); } if (preferencias.language) storage.setItem(CHAVE_IDIOMA, preferencias.language);
  ```
- **validateLoginForm()** — `src/pages/AuthPage.tsx`
  ```
  const result = loginSchema.safeParse({ email, password }); if (!result.success) { const porCampo: FieldErrors = {}; for (const issue of result.error.issues) { const campo = issue.path[0]; if (campo === 'email' || campo === 'password') porCampo[campo] ??= issue.message; } setFieldErrors(porCampo); return false; } setFieldErrors({}); return true;
  ```
- **valorDaMetrica(valor: number, metrica: MetricaTop)** — `src/pages/CacheMonitoringPage.tsx`
  ```
  if (metrica === 'avg_rating') { return valor > 0 ? `${valor.toFixed(1)} ★` : 'sem nota'; } return `${valor} entregas`;
  ```
- **validatePassword()** — `src/pages/ResetPasswordPage.tsx`
  ```
  const result = passwordSchema.safeParse(password); if (!result.success) { setErrors(result.error.issues.map(e => e.message)); return false; } if (password !== confirmPassword) { setErrors(['As senhas não coincidem']); return false; } setErrors([]); return true;
  ```
- **calculateSecurityScore()** — `src/pages/SecurityDashboardPage.tsx`
  ```
  const checks = { mfaEnabled: isMFAEnabled ? 20 : 0, hasPasskeys: hasPasskeys ? 15 : 0, hasRole: (userRoles?.length || 0) > 0 ? 15 : 0, noBlockedActivity: rateLimitStats.blockedRequests === 0 ? 20 : 10, recentLoginSuccess: authStats.successful > authStats.failed ? 15 : 5, // Monitoring counts only when auth events are actually being recorded. activeMonitoring: authStats.total > 0 ? 15 : 0, }; return Object.values(checks).reduce((a, b) => a + b, 0);
  ```
- **valorLegivel(valor: unknown)** — `src/pages/externalData/ExternalRecordDialog.tsx`
  ```
  if (valor === null || valor === undefined || valor === '') return null; if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não'; if (Array.isArray(valor)) return valor.length ? valor.join(', ') : null; if (typeof valor === 'object') return JSON.stringify(valor); return String(valor);
  ```
- **calcularRota()** — `src/pages/map-tools/RouteTab.tsx`
  ```
  rota.mutate( { origin: origem, destination: destino, waypoints, profile: perfil }, { onSuccess: () => toast.success('Rota calculada!'), onError: (e) => toast.error('Erro', { description: e.message }), }, );
  ```
- **calcularMatriz()** — `src/pages/map-tools/RouteTab.tsx`
  ```
  matriz.mutate( { origins: pontos, destinations: pontos, profile: perfil }, { onSuccess: () => toast.success('Matriz calculada!'), onError: (e) => toast.error('Erro', { description: e.message }), }, );
  ```
- **generateFingerprint(name: string, message: string, stack?: string)** — `src/services/errorMonitoring.ts`
  ```
  const significantStack = stack?.split('\n').slice(0, 3).join('') ?? ''; const raw = `${name}::${message}::${significantStack}`; let hash = 0; for (let i = 0; i < raw.length; i++) { const char = raw.charCodeAt(i); hash = ((hash << 5) - hash) + char; hash |= 0; } return `fp_${Math.abs(hash).toString(36)}`;
  ```
- **generateErrorId()** — `src/services/errorMonitoring.ts`
  ```
  return `ERR-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`;
  ```
- **calculatePerformanceScore(metrics: Record<string, Metric>)** — `src/utils/webVitals.ts`
  ```
  const weights = { LCP: 0.25, INP: 0.30, // INP is now a Core Web Vital CLS: 0.25, FCP: 0.10, TTFB: 0.10, }; let score = 0; let totalWeight = 0; for (const [name, weight] of Object.entries(weights)) { const metric = metrics[name]; if (metric) { const metricRating = metric.rating; const metricScore = metricRating === 'good' ? 100 : metricRating === 'needs-improvement' ? 50 : 0; score += metricScore * weight; totalWeight += weight; } } return totalWeight > 0 ? Math.round(score / totalWeight * 100) …
  ```
- **coordenadasValidas(location: ZappLocation)** — `supabase/functions/_shared/channels/zapp.ts`
  ```
  const { lat, lng } = location; return typeof lat === "number" && Number.isFinite(lat) && lat >= -90 && lat <= 90 && typeof lng === "number" && Number.isFinite(lng) && lng >= -180 && lng <= 180;
  ```
- **contatoValido(contact: ZappContact)** — `supabase/functions/_shared/channels/zapp.ts`
  ```
  return typeof contact.name === "string" && contact.name.trim().length > 0 && typeof contact.phone === "string" && contact.phone.trim().length > 0;
  ```
- **escolhasValidas(choices: ZappChoice[])** — `supabase/functions/_shared/channels/zapp.ts`
  ```
  if (!Array.isArray(choices) || choices.length < 2 || choices.length > 10) return false; const digitos = new Set<string>(); const ids = new Set<string>(); for (const choice of choices) { if (!choice || typeof choice !== "object") return false; if (typeof choice.id !== "string" || !choice.id.trim()) return false; if (typeof choice.label !== "string" || !choice.label.trim()) return false; if (typeof choice.digit !== "string" || !/^[0-9]{1,2}$/u.test(choice.digit)) return false; if (digitos.has(choi …
  ```
- **generateSignature(secret: string, method: string, path: string, timestamp: string | number, body: string,)** — `supabase/functions/_shared/lalamove/signature.ts`
  ```
  return hmacSha256Hex(secret, canonicalSignatureString(method, path, timestamp, body));
  ```
- **shouldSendNextStop(supabase: MessagingClient, orderId: string,)** — `supabase/functions/_shared/messaging/auto-notices.ts`
  ```
  const { count: total } = await supabase .from("lalamove_stops") .select("id", { count: "exact", head: true }) .eq("order_id", orderId); if ((total ?? 0) < MULTI_STOP_MIN) return false; const { count: open } = await supabase .from("lalamove_stops") .select("id", { count: "exact", head: true }) .eq("order_id", orderId) .is("completed_at", null); return (open ?? 0) > 0;
  ```
- **shouldScheduleFallback(input: FallbackScheduleInput)** — `supabase/functions/_shared/messaging/fallback.ts`
  ```
  if (input.sentChannel !== "whatsapp") return false; if (input.smsProvider === "none") return false; if (!input.ledgerId) return false; if (!input.text || input.text.trim().length === 0) return false; return ( input.fallbackAfterMin >= MIN_FALLBACK_AFTER_MIN && input.fallbackAfterMin <= MAX_FALLBACK_AFTER_MIN );
  ```
- **canTrack(ctx: InboundContext)** — `supabase/functions/_shared/messaging/inbound-actions.ts`
  ```
  return Boolean(ctx.driverId) && ctx.hasDriverPosition;
  ```
- **canaisCandidatos(settings: MessagingSettings, preferido: string | null,)** — `supabase/functions/_shared/messaging/manual.ts`
  ```
  const whatsappLigado = settings.whatsappProvider !== "off"; const smsLigado = settings.smsProvider !== "none"; const whatsapp: MessageChannel = "whatsapp"; const sms: MessageChannel = "sms"; if (preferido === "sms") return smsLigado ? [sms] : []; if (preferido === "whatsapp") return whatsappLigado ? [whatsapp] : []; return [ ...(whatsappLigado ? [whatsapp] : []), ...(smsLigado ? [sms] : []), ];
  ```
- **shouldFallback(sentAt: Date | null, now: Date, fallbackAfterMin: number,)** — `supabase/functions/_shared/messaging/router.ts`
  ```
  if (!sentAt) return false; if (fallbackAfterMin <= 0) return false; return now.getTime() - sentAt.getTime() >= fallbackAfterMin * 60_000;
  ```
- **applyQuietHours(role: MessageRole, at: Date, hasActiveOrder: boolean, quiet: QuietHours = DEFAULT_QUIET_HOURS,)** — `supabase/functions/_shared/messaging/router.ts`
  ```
  if (role === "driver" && hasActiveOrder) { return { suppressed: false, releaseAt: null }; } if (!isInQuietHours(at, quiet)) return { suppressed: false, releaseAt: null }; const hour = localHour(at, quiet.timezoneOffsetMinutes); // Quantas horas faltam para `endHour`. const hoursUntilOpen = quiet.endHour > hour ? quiet.endHour - hour : 24 - hour + quiet.endHour; const releaseAt = new Date( at.getTime() + hoursUntilOpen * 3_600_000 - (at.getTime() % 3_600_000), ); return { suppressed: true, releas …
  ```
- **iguaisEmTempoConstante(a: string, b: string)** — `supabase/functions/_shared/promo-tarefas/assinatura.ts`
  ```
  if (a.length !== b.length) return false; let diferenca = 0; for (let i = 0; i < a.length; i++) diferenca |= a.charCodeAt(i) ^ b.charCodeAt(i); return diferenca === 0;
  ```
- **validarContrato(tipo: string, versao: number, payload: unknown)** — `supabase/functions/_shared/promo-tarefas/contrato.ts`
  ```
  const esquema = ESQUEMAS[chaveDoContrato(tipo, versao)] as Esquema | undefined; if (!esquema) throw new Error(`contrato_nao_registrado: ${tipo} v${versao}`); const c: Coletor = { erros: [], falhas: [] }; conferir(esquema, payload, 'payload', c); return { ok: c.erros.length === 0, erros: c.erros, falhas: c.falhas };
  ```
- **valorNoCaminho(entrada: unknown, caminho: ReadonlyArray<string | number>)** — `supabase/functions/_shared/promo-tarefas/validacao.ts`
  ```
  let atual = entrada; for (const passo of caminho) { if (atual === null || typeof atual !== 'object') return undefined; atual = (atual as Record<string | number, unknown>)[passo]; } return atual;
  ```
- **calculateStatsFromOrders(orders: any[])** — `supabase/functions/evaluate-driver/index.ts`
  ```
  const total = orders.length; const completed = orders.filter((o: any) => o.outcome === 'SUCCESS').length; const failed = orders.filter((o: any) => o.outcome === 'FAILED' || o.outcome === 'DAMAGED' || o.outcome === 'STOLEN' ).length; const cancelled = orders.filter((o: any) => o.status === 'CANCELLED').length; const delays = orders .filter((o: any) => o.delay_minutes != null) .map((o: any) => o.delay_minutes as number); const avgDelay = delays.length > 0 ? delays.reduce((a: number, b: number) => …
  ```
- **calculateStatsFromDriver(driver: Driver)** — `supabase/functions/evaluate-driver/index.ts`
  ```
  const total = driver.total_deliveries || 0; const completed = driver.completed_deliveries || 0; const failed = driver.failed_deliveries || 0; const cancelled = driver.cancelled_deliveries || 0; return { totalDeliveries: total, completedDeliveries: completed, failedDeliveries: failed, cancelledDeliveries: cancelled, successRate: driver.success_rate || (total > 0 ? (completed / total) * 100 : 0), failureRate: driver.failure_rate || (total > 0 ? (failed / total) * 100 : 0), incidentCount: 0, avgDel …
  ```
- **validateNewToken(token: string | undefined, scopes: string[])** — `supabase/functions/geo-admin/rotation.ts`
  ```
  if (!token) return "Tokens API não devolveu token na criação"; if (tokenKind(token) !== "secret") return `Token criado não é secreto (prefixo ${token.slice(0, 3) || "vazio"})`; if (scopes.length === 0) return "Token criado sem nenhum scope"; return null;
  ```
- **shouldAlert(sample: ErrorRateSample)** — `supabase/functions/geo-gateway/error-monitor.ts`
  ```
  const pct = sample.total > 0 ? Math.round((sample.errors / sample.total) * 10000) / 100 : 0; const fire = sample.total >= ERROR_RATE_MIN_SAMPLES && sample.errors / sample.total > ERROR_RATE_THRESHOLD; return { fire, total: sample.total, errors: sample.errors, pct };
  ```
- **totalDaUapi(uapi: CotacaoUapi)** — `supabase/functions/lalamove-api/compararCotacao.ts`
  ```
  total: number | null; currency: string | null; motivo?: string
  ```
- **statusPodeAvancar(statusAtual: string | null | undefined, codigoUapi: number | undefined,)** — `supabase/functions/lalamove-uapi/import-status.ts`
  ```
  avanca: boolean; status: string | undefined
  ```
- **generateSu()** — `supabase/functions/lalamove-uapi/index.ts`
  ```
  return `${Date.now()}ehll${Math.floor(Math.random() * 1e10)}`;
  ```
- **generateDeviceId()** — `supabase/functions/lalamove-uapi/index.ts`
  ```
  return crypto.randomUUID();
  ```
- **priceCalculate(token: string, args: { from?: { lat?: number; lng?: number }; to?: { lat?: number; lng?: number }; service_id?: number |)** — `supabase/functions/lalamove-uapi/index.ts`
  ```
  const ponto = (p?: { lat?: number; lng?: number }) => p && Number.isFinite(p.lat) && Number.isFinite(p.lng) ? { lat: String(p.lat), lng: String(p.lng) } : undefined; const origem = ponto(args.from); const destino = ponto(args.to); if (!origem || !destino) { return { ret: 1, msg: 'from.lat/lng e to.lat/lng sao obrigatorios' } as { ret: number; data?: unknown; msg?: string }; } return uapiRequest('price_calculate', token, { city_id: parseInt(CITY_ID), from: origem, to: destino, ...(args.service_id …
  ```
- **validateTimestampFreshness(timestamp: string | null | undefined)** — `supabase/functions/lalamove-webhook/index.ts`
  ```
  valid: boolean; reason?: string
  ```
- **applyOrderStatusUpdate(deps: OrderStatusUpdaterDeps, orderUuid: string, newStatus: string, metadata?: Record<string, unknown>,)** — `supabase/functions/lalamove-webhook/orderStatusUpdate.ts`
  ```
  oldStatus: string | null; applied: boolean
  ```
- **computeIdempotencyKey(body: string)** — `supabase/functions/lalamove-webhook/replay.ts`
  ```
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)); return encodeHex(new Uint8Array(hash));
  ```
- **validateHmacSignature(body: string, signature: string | null, secret: string)** — `supabase/functions/lalamove-webhook/security.ts`
  ```
  valid: boolean; reason?: string
  ```
- **validateLalamoveV3Signature(payload: { timestamp?: unknown; signature?: unknown; data?: unknown }, paths: string[], secret: string,)** — `supabase/functions/lalamove-webhook/security.ts`
  ```
  valid: boolean; reason?: string
  ```
- **aplicarNomeDoContato(corpo: Record<string, unknown>, nomeDoServidor: string | null | undefined,)** — `supabase/functions/send-notification/quiet-hours-payload.ts`
  ```
  const metadata = corpo.metadata; if (!metadata || typeof metadata !== "object") return corpo; const lista = (metadata as Record<string, unknown>).recipients; if (!Array.isArray(lista) || lista.length === 0) return corpo; const primeiro = lista[0]; if (!primeiro || typeof primeiro !== "object") return corpo; const nome = typeof nomeDoServidor === "string" && nomeDoServidor.trim() ? nomeDoServidor.trim() : null; const restante = { ...(primeiro as Record<string, unknown>) }; if (nome) restante.name …
  ```
- **shouldAttachStaticMap(type: string)** — `supabase/functions/send-notification/static-map.ts`
  ```
  return MEDIA_ALERT_TYPES.has(type);
  ```
- **applyMetadata(client: LedgerClient, row: InboundRow, effect: Extract<InboundEffect, { kind: "order_metadata" }>, now: string,)** — `supabase/functions/zapp-callback/inbound-exec.ts`
  ```
  ok: boolean; reason?: string
  ```
- **applyNote(client: LedgerClient, row: InboundRow, key: string, value: string,)** — `supabase/functions/zapp-callback/inbound-exec.ts`
  ```
  ok: boolean; reason?: string
  ```
- **applyEffect(client: LedgerClient, row: InboundRow, effect: InboundEffect, now: string,)** — `supabase/functions/zapp-callback/inbound-exec.ts`
  ```
  applied?: string; skipped?: { reason: string; effect: string }; failed?: { reason: string; effect: string }
  ```
- **applyInboundEffects(client: LedgerClient, write: LedgerWrite, replied: Record<string, unknown> | null, ids: ReplyIds, inserted: ApplyResult,)** — `supabase/functions/zapp-callback/ledger.ts`
  ```
  const inbound = write.inbound!; const event = typeof replied?.event === "string" ? replied.event : null; try { const reply = classifyReply(event, inbound.text ?? "", choicesFromMetadata(replied?.metadata)); const position = inbound.location ?? await lookupPosition(client, ids.driverId); const orderStatus = await lookupOrderStatus(client, ids.orderId); const plan = planInboundAction(reply, { orderId: ids.orderId, driverId: ids.driverId, hasDriverPosition: !!position, stopId: ids.stopId, mediaUrl: …
  ```
- **applyCallback(options: ApplyOptions)** — `supabase/functions/zapp-callback/ledger.ts`
  ```
  const { client, write } = options; if (write.ignore) return { outcome: "ignored", reason: write.ignoreReason }; const existing = await findMessage(client, write); if (write.kind === "status") { if (!existing) { // Etapa 16: status sem linha conhecida = envio feito por outro caminho // (operator mandou pelo Zapp, ou a linha ainda nao foi criada). Grava a // referencia minima para nao perder o rastro de entrega. return { outcome: "not_found", reason: "mensagem_desconhecida" }; } const current = ty …
  ```
- **computeSignature(timestamp: number, rawBody: string, secret: string,)** — `supabase/functions/zapp-callback/security.ts`
  ```
  const encoder = new TextEncoder(); const key = await crypto.subtle.importKey( "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"], ); const buf = await crypto.subtle.sign("HMAC", key, encoder.encode(timestamp + "." + rawBody)); return encodeHex(new Uint8Array(buf)).toLowerCase();
  ```

### G.4 Percentuais e multiplicadores no código

| Trecho | Arquivo |
|---|---|
| `// em 51% enquanto quase metade de `src/` nao tinha cobertura.` | `vitest.config.ts` |
| `devolve todos ao comportamento A. Cliques no canto inferior usam a amostra de 5% do heatmap.` | `src/components/admin/telemetry/ExperimentosDeNavegacao.tsx` |
| `* A amostra sai do app: 5% das sessoes mandam `click_grid` com a celula da` | `src/components/admin/telemetry/MapaDeCalorDosCliques.tsx` |
| `? { backgroundColor: `hsl(var(--primary) / ${(0.2 + intensidade * 0.8).toFixed(2)})` }` | `src/components/admin/telemetry/MapaDeCalorDosCliques.tsx` |
| `Verificado toda segunda às 08:00: avisa quando o Voltar do navegador piora mais de 20% ou` | `src/components/admin/telemetry/RegressoesDeNavegacao.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/auth/PasskeySettings.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/components/dashboard/AlertsPanel.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/dashboard/ApprovalQueue.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/dashboard/DashboardHeroSection.tsx` |
| `border-radius:50%;display:flex;align-items:center;justify-content:center;` | `src/components/map/markerFactories.ts` |
| `const arrowLength = Math.min(speed * 0.8, 60);` | `src/components/map/markerFactories.ts` |
| `// no DOM de todo motorista mesmo sem ninguem se mover (a LERP de 5% se aproxima do alvo` | `src/components/map/hooks/useMapMarkers.ts` |
| `// 40 % dos endereços BR medidos (etapa 36) caem em `interpolated`; sem isto o operador` | `src/components/orders/AddressAutocomplete.tsx` |
| `const angle = ((index / actions.length) * Math.PI * 0.75) + Math.PI * 0.625;` | `src/components/ui/fab-variants.tsx` |
| `delay: index * 0.1,` | `src/components/ui/motion.tsx` |
| `const resistance = Math.min(diff * 0.5, threshold * 1.5);` | `src/components/ui/pull-to-refresh.tsx` |
| `transition={{ delay: index * 0.05, duration: MOTION_BASE }}` | `src/components/ui/sparkline.tsx` |
| `transition={{ duration: MOTION_SLOW, delay: index * 0.05, ease: MOTION_EASE }}` | `src/components/ui/timeline-item.tsx` |
| `// merge do passo 4 das notas de integração, 100% desse tráfego vira 422.` | `src/contracts/schemas.generated.ts` |
| `const randomDelay = Math.random() * 0.3;` | `src/hooks/useAchievementsSystem.tsx` |
| `// Quanto pior a pontualidade, mais alto o nivel: 90% e o limiar de` | `src/hooks/usePredictiveAnalysis.ts` |
| `// disparo e 80% marca a faixa grave (o mesmo corte do `impact`).` | `src/hooks/usePredictiveAnalysis.ts` |
| `// em vez do 100% fabricado que escondia atraso. O banco devolve `measured = 0`.` | `src/hooks/useSLAMetrics.ts` |
| `* (Antes era p95/alvo, que marcava 100% consumido quando o p95 apenas` | `src/hooks/useSLOMetrics.ts` |
| `* - Disponibilidade: 99.9% (razão de requisições bem-sucedidas)` | `src/hooks/useSLOMetrics.ts` |
| `* - Taxa de falhas: 1% (proporção de requisições com erro)` | `src/hooks/useSLOMetrics.ts` |
| `* O alvo e "p95 <= latencyP95Ms", entao a violacao tolerada e 5% das` | `src/hooks/useSLOMetrics.ts` |
| `* requisicoes acima do alvo. Consumido = quanto desses 5% ja foi gasto.` | `src/hooks/useSLOMetrics.ts` |
| `// Dentro de 0,1% do alvo ainda é "em risco"` | `src/hooks/useSLOMetrics.ts` |
| `const availBudget = 100 - SLO_TARGETS.availability; // ex.: 0.1%` | `src/hooks/useSLOMetrics.ts` |
| `// Zona de escopo (fe80::1%eth0) nao e aceita pelo tipo INET do Postgres.` | `src/lib/ipValidation.ts` |
| `/** Borda translúcida a 30%. */` | `src/lib/toneClasses.ts` |
| `/** Fundo translúcido a 10% — ícone em quadro pequeno. */` | `src/lib/toneClasses.ts` |
| `/** Fundo translúcido a 20% — ícone em destaque. */` | `src/lib/toneClasses.ts` |
| `transition={{ delay: 0.2 + index * 0.1 }}` | `src/pages/ApprovalsPage.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/pages/IncidentsPage.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/pages/MetricsPage.panels.tsx` |
| `transition={{ delay: 0.2 + index * 0.1 }}` | `src/pages/MetricsPage.tsx` |
| `// Sem entrega concluida hoje nao ha taxa: melhor "sem dados" do que 100% fabricado.` | `src/pages/SLADashboardPage.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/pages/SecurityDashboardPage.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/pages/SecurityDashboardPage.tsx` |
| `// Fonte real de disponibilidade (query_telemetry). Substitui o uptime fixo de 99,9%.` | `src/pages/SystemHealthPage.tsx` |
| `transition={{ delay: idx * 0.05 }}` | `src/pages/approvals/ApprovalCard.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/pages/approvals/ApprovalCard.tsx` |
| `* Item 732: os cards de Motoristas mostravam +5,2% / +12,5% / -8,3% / -15,2%` | `src/pages/drivers/driverStats.ts` |
| `transition={{ delay: idx * 0.1 }}` | `src/pages/heatmap/HeatmapStatsPanel.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/pages/incidents/IncidentDesktopTable.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/pages/incidents/IncidentMobileList.tsx` |
| `80% avisa, 100% bloqueia o envio (exceto cancelamento).` | `src/pages/messagingSettings/ProvidersTab.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/pages/orders/OrderCard.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/pages/roles/RoleHierarchyCard.tsx` |
| `* Etapa 176: amostragem do heatmap de cliques. 5% das sessoes (sorteio estavel` | `src/services/navigationTelemetry.ts` |
| `* Bitrix24 manda query string na URL). Os headers ficam 100% a cargo do` | `supabase/functions/_shared/http.ts` |
| `// merge do passo 4 das notas de integração, 100% desse tráfego vira 422.` | `supabase/functions/_shared/schemas.ts` |
| `* Etapa 141: taxa de falha acima de 20 %. Piso de amostra para nao gritar com` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `* uma mensagem so — 1 falha em 1 envio e 100 %, mas nao e tendencia.` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `/** Etapa 129: 80 % avisa, 100 % avisa mais forte (o corte ja acontece no dispatch). */` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `* 0.23.0: nada neste sistema usa o tipo (regra ativa, robô ou espelho). O evento fica` | `supabase/functions/_shared/promo-tarefas/banco.ts` |
| `/** 0.23.0: regra `para_cada` cuja lista não veio no evento (ex.: pedido.formalizado v1, sem itens). */` | `supabase/functions/_shared/promo-tarefas/banco.ts` |
| `// Etapa 36: `contact_name`/`contact_phone` de `lalamove_stops` eram 100% NULL` | `supabase/functions/lalamove-api/coordinates.ts` |
| `// ficavam NULL em 100% dos pedidos e o /map não desenhava coleta nem entrega.` | `supabase/functions/lalamove-api/coordinates.ts` |
| `// nunca eram escritos (100% NULL em produção) — ficavam como coluna morta e o ponto` | `supabase/functions/lalamove-api/coordinates.ts` |
| `* Regra: com cota baixa (<= 10% ou <= 2 chamadas restantes), a chamada espera` | `supabase/functions/lalamove-api/cotaPreventiva.ts` |
| `// corpo transformaria 100% desse tráfego em 422 — incluindo o cartão de` | `supabase/functions/lalamove-api/index.ts` |
| `* resgatar cupom — nao tem snapshot: chamadas daqui, devolviam 10010 em 100%` | `supabase/functions/lalamove-uapi/escritaUapi.ts` |
| `// Randomly toggle off-route status (3% chance to go off, 20% to return)` | `supabase/functions/simulate-driver-movement/index.ts` |
| `// Randomly toggle stopped status (5% chance)` | `supabase/functions/simulate-driver-movement/index.ts` |
| `// Simulate movement - move 5-15% towards destination with some randomness` | `supabase/functions/simulate-driver-movement/index.ts` |
| `const movePercent = 0.05 + Math.random() * 0.1;` | `supabase/functions/simulate-driver-movement/index.ts` |
| `const randomOffset = () => (Math.random() - 0.5) * 0.0005; // Small random deviation` | `supabase/functions/simulate-driver-movement/index.ts` |
| `return (Math.atan2(y, x) * 180) / Math.PI + 360 % 360;` | `supabase/functions/simulate-driver-movement/replay.ts` |

## H. Parâmetros de negócio (constantes, prazos, limites)

### H.1 Constantes

| Constante | Valor | Arquivo |
|---|---|---|
| `TIMEOUT_CARREGAMENTO_MS` | `10` | `src/components/RouteLoadingGuard.tsx` |
| `SAFE_REMOVAL_THRESHOLD` | `1` | `src/components/admin/telemetry/ContractVersionUsagePanel.tsx` |
| `GRADE` | `20` | `src/components/admin/telemetry/MapaDeCalorDosCliques.tsx` |
| `TOP_ROTAS` | `5` | `src/components/admin/telemetry/MapaDeCalorDosCliques.tsx` |
| `DIAS_MINIMOS` | `30` | `src/components/admin/telemetry/RegressoesDeNavegacao.tsx` |
| `SEMANAS` | `8` | `src/components/admin/telemetry/TempoPorTarefa.tsx` |
| `SWIPE_THRESHOLD` | `100` | `src/components/approvals/SwipeableApprovalCard.tsx` |
| `LIMITE_JANELAS_NAVEGADOR` | `5` | `src/components/dashboard/BatchActionsToolbar.tsx` |
| `IMPORT_MAX_ROWS` | `500` | `src/components/import/csvImportUtil.ts` |
| `IMPORT_MAX_BYTES` | `5` | `src/components/import/csvImportUtil.ts` |
| `CHAVE_MENU_RECOLHIDO` | `'lalamove:menu:recolhido'` | `src/components/layout/preferencias-menu.ts` |
| `CHAVE_MENU_PREFERENCIA_TABLET` | `'lalamove:menu:preferencia-tablet'` | `src/components/layout/preferencias-menu.ts` |
| `CHAVE_CATEGORIAS_ABERTAS` | `'lalamove:menu:categorias-abertas'` | `src/components/layout/preferencias-menu.ts` |
| `ATRASO_BARRA_MS` | `150` | `src/components/layout/route-progresso.ts` |
| `HEATMAP_LAYER` | `'deliveries-heat'` | `src/components/map/GeoHeatmap.tsx` |
| `PICKUP_HEAT_LAYER` | `'pickups-heat'` | `src/components/map/GeoHeatmap.tsx` |
| `CLUSTER_SOURCE` | `'deliveries-clustered'` | `src/components/map/GeoHeatmap.tsx` |
| `CLUSTER_LAYER` | `'deliveries-clusters'` | `src/components/map/GeoHeatmap.tsx` |
| `CLUSTER_COUNT_LAYER` | `'deliveries-cluster-count'` | `src/components/map/GeoHeatmap.tsx` |
| `POINT_LAYER` | `'deliveries-point'` | `src/components/map/GeoHeatmap.tsx` |
| `DEFAULT_ZOOM` | `12` | `src/components/map/LiveMap.tsx` |
| `PING_ALERTA_S` | `120` | `src/components/map/MapHUD.tsx` |
| `DRIVER_ANIM_MS` | `10` | `src/components/map/googleLayers.ts` |
| `TRAIL_MAX_POINTS` | `60` | `src/components/map/googleLayers.ts` |
| `TIPO_ALERTA_MANUAL` | `'OPERATOR_ATTENTION'` | `src/components/map/mapHudAlertaCritico.ts` |
| `TAMANHO_CELULA` | `0.06` | `src/components/map/hooks/useClusterMarkers.ts` |
| `LERP_LIMIAR_GRAUS` | `1` | `src/components/map/hooks/useMapMarkers.ts` |
| `EVENT_BATCH_MS` | `400` | `src/components/map/hooks/useTrackingData.ts` |
| `POINTS_PER_ORDER` | `60` | `src/components/map/hooks/useTrackingTrails.ts` |
| `REFRESH_MS` | `15` | `src/components/map/hooks/useTrackingTrails.ts` |
| `FAR_ZOOM_THRESHOLD` | `11.5` | `src/components/map/liveMap/useLiveMapState.ts` |
| `VERY_FAR_ZOOM_THRESHOLD` | `9.5` | `src/components/map/liveMap/useLiveMapState.ts` |
| `BATCH_SIZE` | `20` | `src/components/orders/ImportCSVDialog.tsx` |
| `CSV_MAX_ROWS` | `500` | `src/components/orders/csvImport.ts` |
| `CSV_MAX_BYTES` | `5` | `src/components/orders/csvImport.ts` |
| `QUOTE_SAFETY_MARGIN_MS` | `45` | `src/components/orders/newOrder/useOrderSubmission.ts` |
| `LIMITE` | `1000` | `src/components/orders/orderDetail/ManualMessageComposer.tsx` |
| `MAX_RECENT_PAGES` | `5` | `src/components/ui/breadcrumb-config.ts` |
| `SONDA_TTL_BOM_MS` | `5` | `src/hooks/healthChecks.ts` |
| `SONDA_TTL_RUIM_MS` | `60` | `src/hooks/healthChecks.ts` |
| `MAX_HISTORICO` | `20` | `src/hooks/navegacao.ts` |
| `CHAVE_HISTORICO` | `'lalamove:navegacao:historico'` | `src/hooks/navegacaoProviders.tsx` |
| `JANELA_HORAS` | `24` | `src/hooks/rateLimitChart.ts` |
| `FUSO` | `'America/Sao_Paulo'` | `src/hooks/rateLimitChart.ts` |
| `MOBILE_BREAKPOINT` | `768` | `src/hooks/use-mobile.tsx` |
| `TABLET_BREAKPOINT` | `1024` | `src/hooks/use-mobile.tsx` |
| `MAX_RECENT_SEARCHES` | `5` | `src/hooks/useCommandPaletteSearch.ts` |
| `CONTACTS_PAGE_SIZE` | `1000` | `src/hooks/useContacts.ts` |
| `CONTACTS_MAX_PAGES` | `50` | `src/hooks/useContacts.ts` |
| `TREND_RISE_THRESHOLD` | `0.5` | `src/hooks/useContractVersionUsage.ts` |
| `SUSTAINED_MIN_DAYS` | `3` | `src/hooks/useContractVersionUsage.ts` |
| `SERIE_DIAS` | `14` | `src/hooks/useDashboardStats.ts` |
| `PAGE_SIZE` | `1000` | `src/hooks/useDeliveryMetrics.ts` |
| `PAGE_SIZE` | `1000` | `src/hooks/useDeliveryMetrics.ts` |
| `TITULO_BASE` | `'Lalamove Guardian - Monitoramento de Entregas'` | `src/hooks/useDocumentTitle.ts` |
| `PAGINA` | `1000` | `src/hooks/useErrorLogs.ts` |
| `SESSION_TTL_MS` | `170` | `src/hooks/useGeoSearch.ts` |
| `DEFAULT_BIAS_RADIUS_M` | `50` | `src/hooks/useGeoSearch.ts` |
| `INCIDENTS_PAGE_SIZE` | `1000` | `src/hooks/useIncidents.ts` |
| `HOURS_LOOKBACK` | `24` | `src/hooks/useLalamoveQuota.ts` |
| `SAMPLE_LIMIT` | `2000` | `src/hooks/useLalamoveQuota.ts` |
| `PAGE_SIZE` | `20` | `src/hooks/useLalamoveUapi.ts` |
| `FLEET_PAGE_SIZE` | `50` | `src/hooks/useLalamoveUapi.ts` |
| `PASSO_PADRAO` | `30` | `src/hooks/useListaProgressiva.ts` |
| `STATIC_IMAGE_TTL_MS` | `7` | `src/hooks/useMapbox.ts` |
| `LIMITE_DE_METRICAS` | `5000` | `src/hooks/useMessagingMetrics.ts` |
| `OUTLIER_DE_ENTREGA_MS` | `72` | `src/hooks/useMessagingMetrics.ts` |
| `LIMITE_PEDIDOS_PREVIA` | `20` | `src/hooks/useMessagingOrderVariables.ts` |
| `HISTORY_LIMIT` | `200` | `src/hooks/useNotificationHistory.ts` |
| `DB_VERSION` | `1` | `src/hooks/useOfflineStorage.ts` |
| `ORDER_MESSAGES_LIMIT` | `100` | `src/hooks/useOrderMessages.ts` |
| `DEBOUNCE_MS` | `800` | `src/hooks/useRascunhoPedido.ts` |
| `RATE_LIMIT_PAGE_SIZE` | `100` | `src/hooks/useRateLimiting.ts` |
| `RATE_LIMIT_CHART_HOURS` | `24` | `src/hooks/useRateLimiting.ts` |
| `RATE_LIMIT_CHART_MAX_ROWS` | `5000` | `src/hooks/useRateLimiting.ts` |
| `PAGE_SIZE` | `20` | `src/hooks/useRecentOrders.ts` |
| `PEDIDOS_FALLBACK_MS` | `5` | `src/hooks/useRecentOrders.ts` |
| `PRECISION` | `3` | `src/hooks/useRegionResolver.ts` |
| `MAX_PER_RUN` | `60` | `src/hooks/useRegionResolver.ts` |
| `CONCURRENCY` | `5` | `src/hooks/useRegionResolver.ts` |
| `BACKEND_CHUNK` | `100` | `src/hooks/useRegionResolver.ts` |
| `LIMITE_DE_BECO_MS` | `3` | `src/hooks/useRegistroDeNavegacao.ts` |
| `ALVO_INTERNO` | `'button, a, input, select, textarea, [role="` | `src/hooks/useRegistroDeNavegacao.ts` |
| `CHAVE_MAPA` | `'lalamove:scroll-por-rota'` | `src/hooks/useScrollRestoration.ts` |
| `SYNC_PENDING_ACTIONS_EVENT` | `'lalamove:sync-pending-actions'` | `src/hooks/useServiceWorker.ts` |
| `STALE_TIME_MS` | `30` | `src/hooks/useSidebarCounts.ts` |
| `LIMITE_ESPERA_MS` | `1000` | `src/hooks/useTransicaoDeRota.ts` |
| `WEBHOOK_PAGE_SIZE` | `50` | `src/hooks/useWebhookEvents.ts` |
| `PAGE_SIZE` | `1000` | `src/hooks/advancedReports/tipos.ts` |
| `MAX_PAGES` | `20` | `src/hooks/advancedReports/tipos.ts` |
| `ATTRIBUTION` | `'© Mapbox © OpenStreetMap'` | `src/hooks/mapbox/helpers.ts` |
| `RESULT` | `'lovable-preview-auth:result'` | `src/integrations/supabase/previewAuthStorage.ts` |
| `TIMEOUT` | `2000` | `src/integrations/supabase/previewAuthStorage.ts` |
| `RETRY_DELAY` | `250` | `src/integrations/supabase/previewAuthStorage.ts` |
| `JANELA_EVENTOS_MS` | `1000` | `src/lib/activeDeliveries.ts` |
| `REDE_SEGURANCA_MS` | `30` | `src/lib/activeDeliveries.ts` |
| `REDE_SEGURANCA_CAIDA_MS` | `15` | `src/lib/activeDeliveries.ts` |
| `ALERT_RULE_CHANNEL` | `'in_app'` | `src/lib/alertRuleChannel.ts` |
| `MAX_DELIVERY_MINUTES` | `480` | `src/lib/deliveryDuration.ts` |
| `EXPERIMENTO_ROTULO_VOLTAR` | `'back-button-label'` | `src/lib/experiment.ts` |
| `EXPERIMENTO_FAB_MOBILE` | `'fab-mobile'` | `src/lib/experiment.ts` |
| `FLAG_NAV_V2` | `'nav-v2'` | `src/lib/flags.ts` |
| `FLAG_NAV_AB` | `'nav-ab'` | `src/lib/flags.ts` |
| `LOCALE` | `'pt-BR'` | `src/lib/format.ts` |
| `TIME_ZONE` | `'America/Sao_Paulo'` | `src/lib/format.ts` |
| `FALLBACK_CURRENCY` | `'BRL'` | `src/lib/format.ts` |
| `EMPTY_ERROR` | `'Informe o IP'` | `src/lib/ipValidation.ts` |
| `CHANGE_DRIVER_MIN_WAIT_MINUTES` | `15` | `src/lib/lalamoveOrderEdit.ts` |
| `MAX_PRIORITY_FEE_BRL` | `500` | `src/lib/lalamoveOrderEdit.ts` |
| `STOP_ADDRESS_MIN` | `8` | `src/lib/lalamoveOrderEdit.ts` |
| `STOP_REMARKS_MAX` | `200` | `src/lib/lalamoveOrderEdit.ts` |
| `UAPI_TIME_ZONE` | `'America/Sao_Paulo'` | `src/lib/lalamoveUapiPayload.ts` |
| `RETRY_FLAG` | `'lazy-retry-flag'` | `src/lib/lazyWithRetry.ts` |
| `OPERATION_TIME_ZONE` | `'America/Sao_Paulo'` | `src/lib/localDay.ts` |
| `MOTION_FAST` | `0.12` | `src/lib/motion.ts` |
| `MOTION_BASE` | `0.2` | `src/lib/motion.ts` |
| `MOTION_SLOW` | `0.32` | `src/lib/motion.ts` |
| `CHAVE` | `'lalamove:newOrderDraft'` | `src/lib/rascunhoPedido.ts` |
| `SUFIXO_RASCUNHO` | `'draft'` | `src/lib/rascunhoPedido.ts` |
| `TTL_RASCUNHO_MS` | `12` | `src/lib/rascunhoPedido.ts` |
| `VERSAO_RASCUNHO` | `1` | `src/lib/rascunhoPedido.ts` |
| `RISK_MEDIUM_FROM` | `2.5` | `src/lib/riskLevel.ts` |
| `RISK_HIGH_FROM` | `5` | `src/lib/riskLevel.ts` |
| `RISK_CRITICAL_FROM` | `7.5` | `src/lib/riskLevel.ts` |
| `OMITIDO` | `'[omitido]'` | `src/lib/saidaSegura.ts` |
| `TELEFONE_RESTRITO` | `'***RESTRITO***'` | `src/lib/telefoneRestrito.ts` |
| `TELEFONE_INDISPONIVEL` | `'indisponível'` | `src/lib/telefoneRestrito.ts` |
| `UAPI_SESSION_MISSING_MESSAGE` | `'Sessão UAPI não configurada.'` | `src/lib/uapiErrors.ts` |
| `SNAPSHOT_STALE_MINUTES` | `60` | `src/lib/uapiSnapshot.ts` |
| `CANAL_UI` | `'lalamove-ui'` | `src/lib/uiChannel.ts` |
| `CHAVE_IDIOMA` | `'i18nextLng'` | `src/lib/userPreferences.ts` |
| `TEXTO_MAX` | `2000` | `src/lib/zappWeb.ts` |
| `PAGE_SIZE` | `25` | `src/pages/ExternalDataPage.tsx` |
| `SIMULATION_ENVIRONMENT_DISABLED` | `'SIMULATION_DISABLED'` | `src/pages/LiveMapPage.tsx` |
| `JANELA_RECENTE_DIAS` | `30` | `src/pages/drivers/driverStats.ts` |
| `UM_DIA_MS` | `24` | `src/pages/drivers/driverStats.ts` |
| `DESCRICAO_PADRAO` | `'Importado via CSV'` | `src/pages/ip-whitelist/ImportIPsDialog.tsx` |
| `OPTIMIZATION_THRESHOLD_PCT` | `5` | `src/pages/map-tools/OptimizationTab.tsx` |
| `FALLBACK_NONE` | `'none'` | `src/pages/mapsSettings/constantes.ts` |
| `MAX_ACOES_RAPIDAS` | `2` | `src/routes/route-config.ts` |
| `DRIVERS_PAGE_SIZE` | `1000` | `src/services/drivers.ts` |
| `DRIVERS_MAX_PAGES` | `50` | `src/services/drivers.ts` |
| `INCIDENT_SCAN_LIMIT` | `5000` | `src/services/drivers.ts` |
| `PENDING_PAGE_SIZE` | `20` | `src/services/drivers.ts` |
| `RISK_PAGE_SIZE` | `1000` | `src/services/drivers.ts` |
| `ALREADY_DECIDED` | `'ALREADY_DECIDED'` | `src/services/drivers.ts` |
| `DEDUP_WINDOW_MS` | `30` | `src/services/errorMonitoring.ts` |
| `TAMANHO_DO_LOTE` | `10` | `src/services/navigationTelemetry.ts` |
| `ESPERA_DO_LOTE_MS` | `5` | `src/services/navigationTelemetry.ts` |
| `MAXIMO_NO_BUFFER` | `50` | `src/services/navigationTelemetry.ts` |
| `AMOSTRA_DO_HEATMAP` | `0.05` | `src/services/navigationTelemetry.ts` |
| `SEMENTE_DO_LOTE` | `2` | `src/services/navigationTelemetry.ts` |
| `PEDIDOS_PAGE_SIZE` | `20` | `src/services/orders.ts` |
| `TELEFONES_POR_LOTE` | `100` | `src/services/orders.ts` |
| `EXPORT_PAGE_SIZE` | `1000` | `src/services/orders.ts` |
| `INCIDENT_SCAN_LIMIT` | `5000` | `src/services/reportData.ts` |
| `REPORT_PAGE_SIZE` | `1000` | `src/services/reportData.ts` |
| `REPORT_MAX_PAGES` | `100` | `src/services/reportData.ts` |
| `ALERT_RULE_CHANNEL` | `"in_app"` | `supabase/functions/_shared/alert-rule.ts` |
| `DEFAULT_VERSION` | `"v1"` | `supabase/functions/_shared/contract.ts` |
| `RECOMMENDED_VERSION` | `"v2"` | `supabase/functions/_shared/contract.ts` |
| `REMETENTE_PADRAO_ENV` | `"EMAIL_FROM"` | `supabase/functions/_shared/emailSender.ts` |
| `REMETENTE_SEGURANCA_ENV` | `"EMAIL_FROM_SEGURANCA"` | `supabase/functions/_shared/emailSender.ts` |
| `MAX_TRACKING_AGE_MIN` | `15` | `supabase/functions/_shared/guardian-freshness.ts` |
| `POD_ALERT_LOOKBACK_HOURS` | `24` | `supabase/functions/_shared/guardian-freshness.ts` |
| `DEFAULT_TIMEOUT_MS` | `10` | `supabase/functions/_shared/http.ts` |
| `TIMEOUT_CURTO_MS` | `10` | `supabase/functions/_shared/httpTimeout.ts` |
| `TIMEOUT_MEDIO_MS` | `25` | `supabase/functions/_shared/httpTimeout.ts` |
| `TIMEOUT_LONGO_MS` | `60` | `supabase/functions/_shared/httpTimeout.ts` |
| `TIMEOUT_LOTE_MS` | `120` | `supabase/functions/_shared/httpTimeout.ts` |
| `REQUEST_ID_HEADER` | `"x-request-id"` | `supabase/functions/_shared/request-id.ts` |
| `RISK_MEDIUM_FROM` | `2.5` | `supabase/functions/_shared/risk.ts` |
| `RISK_HIGH_FROM` | `5` | `supabase/functions/_shared/risk.ts` |
| `RISK_CRITICAL_FROM` | `7.5` | `supabase/functions/_shared/risk.ts` |
| `VERSAO_PADRAO` | `'5.79.1'` | `supabase/functions/_shared/uapiVersion.ts` |
| `DEFAULT_TIMEOUT_MS` | `10` | `supabase/functions/_shared/channels/sms.ts` |
| `API_VERSION` | `"1"` | `supabase/functions/_shared/channels/zapp.ts` |
| `DEFAULT_TIMEOUT_MS` | `15` | `supabase/functions/_shared/channels/zapp.ts` |
| `DEFAULT_TTL_MINUTES` | `30` | `supabase/functions/_shared/channels/zapp.ts` |
| `MULTI_STOP_MIN` | `3` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `SCHEDULED_REMINDER_WINDOW_MIN` | `30` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `CONFIRMATION_DUE_MIN` | `2` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `CONFIRMATION_LOOKBACK_HOURS` | `6` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `CONFIRMATION_TIMEOUT_DEFAULT_MIN` | `5` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `ESCALATION_LOOKBACK_HOURS` | `6` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `SMS_OPT_OUT_FOOTER` | `" Responda SAIR para nao receber mais."` | `supabase/functions/_shared/messaging/dispatch.ts` |
| `MIN_FALLBACK_AFTER_MIN` | `1` | `supabase/functions/_shared/messaging/fallback.ts` |
| `MAX_FALLBACK_AFTER_MIN` | `24` | `supabase/functions/_shared/messaging/fallback.ts` |
| `RATE_WINDOW_MS` | `10` | `supabase/functions/_shared/messaging/notify-driver.ts` |
| `BUDGET_WARN_RATIO` | `0.8` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `FAILURE_RATE_THRESHOLD` | `0.2` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `FAILURE_RATE_MIN_SAMPLES` | `5` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `FAILURE_WINDOW_MIN` | `60` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `STUCK_CALLBACK_MIN` | `15` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `CHANNEL_NOTICE_MAX_HOURS` | `48` | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| `JANELA_SEGUNDOS` | `300` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `CABECALHO_ASSINATURA` | `'x-webhook-signature'` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `CABECALHO_TIMESTAMP` | `'x-timestamp'` | `supabase/functions/_shared/promo-tarefas/assinatura.ts` |
| `VALOR` | `'[A-Za-z0-9_.-]+'` | `supabase/functions/_shared/promo-tarefas/chaveNegocio.ts` |
| `CABECALHO_CONTRATO` | `'x-evento-contrato'` | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| `CHAVE_PADRAO` | `'ativa'` | `supabase/functions/_shared/promo-tarefas/envelope.ts` |
| `MS_HORA` | `3` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MS_DIA` | `86` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MAX_HORAS_SOMA` | `20` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `MAX_DIAS` | `3700` | `supabase/functions/_shared/promo-tarefas/horasUteis.ts` |
| `STATUS_VALIDACAO` | `422` | `supabase/functions/_shared/promo-tarefas/validacao.ts` |
| `CABECALHO_DESCONTINUADO` | `'x-promo-descontinuado'` | `supabase/functions/_shared/promo-tarefas/versionamento.ts` |
| `DEFAULT_STOPPED_WARNING_MINUTES` | `5` | `supabase/functions/check-driver-alerts/index.ts` |
| `DEFAULT_STOPPED_CRITICAL_MINUTES` | `10` | `supabase/functions/check-driver-alerts/index.ts` |
| `DEFAULT_POD_DEADLINE_MINUTES` | `30` | `supabase/functions/check-driver-alerts/index.ts` |
| `HEALTH_ADDRESS` | `'Avenida Paulista 1578, São Paulo'` | `supabase/functions/check-external-api/index.ts` |
| `PAGE` | `1000` | `supabase/functions/dp-sync/index.ts` |
| `RECENCY_WARN_DAYS` | `30` | `supabase/functions/evaluate-driver/risk.ts` |
| `RECENCY_BAD_DAYS` | `60` | `supabase/functions/evaluate-driver/risk.ts` |
| `DIA_MS` | `86` | `supabase/functions/evaluate-driver/risk.ts` |
| `SEARCH_SCAN_LIMIT` | `500` | `supabase/functions/external-companies/index.ts` |
| `REVOKE_AFTER_MS` | `10` | `supabase/functions/geo-admin/rotation.ts` |
| `ERROR_RATE_THRESHOLD` | `0.05` | `supabase/functions/geo-gateway/error-monitor.ts` |
| `ERROR_RATE_MIN_SAMPLES` | `20` | `supabase/functions/geo-gateway/error-monitor.ts` |
| `ERROR_RATE_WINDOW_MINUTES` | `60` | `supabase/functions/geo-gateway/error-monitor.ts` |
| `ERROR_ALERT_COOLDOWN_MINUTES` | `60` | `supabase/functions/geo-gateway/error-monitor.ts` |
| `PLACES_BASE` | `"https://places.googleapis.com/v1"` | `supabase/functions/geo-gateway/providers/google.ts` |
| `GEOCODE_BASE` | `"https://maps.googleapis.com/maps/api/geocode/json"` | `supabase/functions/geo-gateway/providers/google.ts` |
| `STATIC_BASE` | `"https://maps.googleapis.com/maps/api/staticmap"` | `supabase/functions/geo-gateway/providers/google.ts` |
| `BASE` | `"https://api.mapbox.com"` | `supabase/functions/geo-gateway/providers/mapbox.ts` |
| `PRAZO_CONSULTA_MS` | `3` | `supabase/functions/health/index.ts` |
| `CACHE_TTL_MS` | `10` | `supabase/functions/health/probe.ts` |
| `ETA_TRAFFIC_THRESHOLD_MIN` | `15` | `supabase/functions/job-worker/index.ts` |
| `ETA_MIN_INTERVAL_MS` | `60` | `supabase/functions/job-worker/index.ts` |
| `ETA_MIN_MOVED_M` | `300` | `supabase/functions/job-worker/index.ts` |
| `GEO_POSITION_MAX_AGE_MIN` | `120` | `supabase/functions/job-worker/index.ts` |
| `CLOCK_SKEW_LIMITE_MS` | `30` | `supabase/functions/lalamove-api/clockSkew.ts` |
| `COTA_BAIXA_MINIMA` | `2` | `supabase/functions/lalamove-api/cotaPreventiva.ts` |
| `COTA_BAIXA_FRACAO` | `0.1` | `supabase/functions/lalamove-api/cotaPreventiva.ts` |
| `ESPERA_MAXIMA_MS` | `5` | `supabase/functions/lalamove-api/cotaPreventiva.ts` |
| `QUOTATION_TTL_MS` | `5` | `supabase/functions/lalamove-api/cotacaoPersistida.ts` |
| `LALAMOVE_MARKET` | `'BR'` | `supabase/functions/lalamove-api/index.ts` |
| `TIMEOUT_MS` | `25` | `supabase/functions/lalamove-api/index.ts` |
| `DEADLINE_MS` | `45` | `supabase/functions/lalamove-api/index.ts` |
| `BULK_DEADLINE_MS` | `240` | `supabase/functions/lalamove-api/index.ts` |
| `QUOTATION_REVALIDATE_AFTER_MS` | `4` | `supabase/functions/lalamove-api/index.ts` |
| `SYNC_404_PARA_ENCERRAR` | `2` | `supabase/functions/lalamove-api/index.ts` |
| `TELEFONE_RESTRITO` | `"***RESTRITO***"` | `supabase/functions/lalamove-api/telefoneRestrito.ts` |
| `TIMEOUT_MS` | `25` | `supabase/functions/lalamove-gateway/index.ts` |
| `REFRESH_AFTER_HOURS` | `20` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `EXPIRY_HOURS` | `24` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `CLAIM_WINDOW_SECONDS` | `1` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `ALERT_DEDUP_WINDOW_SECONDS` | `86` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `TIMEOUT_MS` | `25` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `SNAPSHOT_STALE_MINUTES` | `120` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `WEBHOOK_SILENCE_MINUTES` | `360` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `WALLET_LOW_FEN` | `5000` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `HCOUNTRY` | `'20000'` | `supabase/functions/lalamove-token-refresh/uapi-direct.ts` |
| `HLANG` | `'pt_BR'` | `supabase/functions/lalamove-token-refresh/uapi-direct.ts` |
| `FAVORITAR` | `'fleet_add_favorite_web'` | `supabase/functions/lalamove-uapi/escritaUapi.ts` |
| `DESFAVORITAR` | `'fleet_del_favorite_web'` | `supabase/functions/lalamove-uapi/escritaUapi.ts` |
| `BLOQUEAR` | `'fleet_add_ban'` | `supabase/functions/lalamove-uapi/escritaUapi.ts` |
| `DESBLOQUEAR` | `'fleet_del_ban'` | `supabase/functions/lalamove-uapi/escritaUapi.ts` |
| `MAX_PAGES_PADRAO` | `400` | `supabase/functions/lalamove-uapi/import-history.ts` |
| `MAX_PAGES_MINIMO` | `390` | `supabase/functions/lalamove-uapi/import-history.ts` |
| `HCOUNTRY` | `'20000'` | `supabase/functions/lalamove-uapi/index.ts` |
| `HLANG` | `'pt_BR'` | `supabase/functions/lalamove-uapi/index.ts` |
| `TIMEOUT_MS` | `25` | `supabase/functions/lalamove-uapi/index.ts` |
| `VERIFICATION_WINDOW_MS` | `2` | `supabase/functions/lalamove-uapi/session-health.ts` |
| `STATEMENT_PAGE_SIZE` | `20` | `supabase/functions/lalamove-uapi/statement-history.ts` |
| `MAX_ITEMS` | `2` | `supabase/functions/lalamove-webhook/editSummary.ts` |
| `DRIVER_AUTO_EVALUATION_FLAG` | `"driver_auto_evaluation"` | `supabase/functions/lalamove-webhook/featureFlag.ts` |
| `WEBHOOK_MAX_AGE_MS` | `24` | `supabase/functions/lalamove-webhook/index.ts` |
| `WEBHOOK_FUTURE_TOLERANCE_MS` | `5` | `supabase/functions/lalamove-webhook/index.ts` |
| `RATE_LIMIT_WINDOW_MS` | `60000` | `supabase/functions/lalamove-webhook/replay.ts` |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | `supabase/functions/lalamove-webhook/replay.ts` |
| `RATE_LIMIT_BLOCK_DURATION_MS` | `300000` | `supabase/functions/lalamove-webhook/replay.ts` |
| `AGGREGATE_WINDOW_MS` | `60` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `MAX_REASONS` | `10` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `MAX_SAMPLES` | `3` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `MAX_SAMPLE_CHARS` | `300` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `SLOW_MS` | `3000` | `supabase/functions/mcp-query/index.ts` |
| `VERY_SLOW_MS` | `8000` | `supabase/functions/mcp-query/index.ts` |
| `LIMITE_DESAFIOS_POR_IP` | `10` | `supabase/functions/passkey-login/limite.ts` |
| `JANELA_DESAFIOS_SEGUNDOS` | `300` | `supabase/functions/passkey-login/limite.ts` |
| `MAX_IP_PER_WINDOW` | `5` | `supabase/functions/password-reset-request/rules.ts` |
| `MAX_EMAIL_PER_WINDOW` | `2` | `supabase/functions/password-reset-request/rules.ts` |
| `WINDOW_MS` | `15` | `supabase/functions/password-reset-request/rules.ts` |
| `MAX_EMAIL_LENGTH` | `254` | `supabase/functions/password-reset-request/rules.ts` |
| `AI_REQUESTS_PER_MINUTE` | `10` | `supabase/functions/route-analyzer/gate.ts` |
| `PAGE` | `1000` | `supabase/functions/singu-sync/index.ts` |
| `CONCORRENCIA` | `8` | `supabase/functions/singu-sync/index.ts` |
| `LOTE` | `1000` | `supabase/functions/singu-sync/index.ts` |
| `RATE_LIMIT_MAX` | `120` | `supabase/functions/telemetry-csp-report/index.ts` |
| `RATE_LIMIT_WINDOW_MS` | `60` | `supabase/functions/telemetry-csp-report/index.ts` |
| `MAX_BODY_BYTES` | `8192` | `supabase/functions/telemetry-csp-report/report.ts` |
| `MAX_REPORTS` | `5` | `supabase/functions/telemetry-csp-report/report.ts` |
| `MAX_BODY_BYTES` | `4096` | `supabase/functions/web-vitals/payload.ts` |
| `LIMITE_POR_IP` | `60` | `supabase/functions/web-vitals/payload.ts` |
| `JANELA_LIMITE_MS` | `60` | `supabase/functions/web-vitals/payload.ts` |
| `API_VERSION` | `1` | `supabase/functions/zapp-callback/index.ts` |
| `REPLY_COLUMNS` | `"id,status,order_id,driver_id,stop_id,event,metadata"` | `supabase/functions/zapp-callback/ledger.ts` |
| `PREVIEW_MAX` | `280` | `supabase/functions/zapp-callback/payload.ts` |
| `REPLAY_WINDOW_SECONDS` | `5` | `supabase/functions/zapp-callback/security.ts` |

### H.2 Prazos, expirações e janelas de tempo

| Trecho | Arquivo |
|---|---|
| `expect: { timeout: 10_000 },` | `playwright.config.ts` |
| `timeout: 120_000,` | `playwright.config.ts` |
| `timeout: 30_000,` | `playwright.config.ts` |
| `gcTime: 5 * 60 * 1000,` | `src/App.tsx` |
| `setTimeout(() => this.setState({ copied: false }), 2000);` | `src/components/ErrorBoundary.tsx` |
| `case "1h": return 5 * 60 * 1000; // 5 min` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `case "24h": return 60 * 60 * 1000; // 1 hour` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `case "6h": return 30 * 60 * 1000; // 30 min` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `case "7d": return 6 * 60 * 60 * 1000; // 6 hours` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `default: return 60 * 60 * 1000;` | `src/components/admin/telemetry/TelemetryCharts.tsx` |
| `setTimeout(() => setCopied(false), 2000);` | `src/components/auth/MFAEnroll.tsx` |
| `gKeyTimeoutRef.current = setTimeout(() => { setGKeyPressed(false); }, 1500);` | `src/components/layout/AppLayout.tsx` |
| `setTimeout(() => setIsTestingSound(false), 1000);` | `src/components/notifications/SoundSettingsPanel.tsx` |
| `max={toLocalInputValue(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000))}` | `src/components/orders/newOrder/ScheduleSection.tsx` |
| `setTimeout(() => { resetAll(); onOpenChange(false); onSuccess(); }, 1500);` | `src/components/orders/newOrder/useOrderSubmission.ts` |
| `const timer = setTimeout(() => setIsActive(true), 2000);` | `src/components/ui/contextual-hints.tsx` |
| `setTimeout(() => setCopied(false), 2000);` | `src/components/ui/timeline-item.tsx` |
| `const SONDA_TTL_BOM_MS = 5 * 60 * 1000;` | `src/hooks/healthChecks.ts` |
| `timeoutRef.current = setTimeout(() => { announcer.textContent = ''; }, 1000);` | `src/hooks/useAccessibility.tsx` |
| `const timer = setTimeout(onDismiss, 5000);` | `src/hooks/useAchievementsSystem.tsx` |
| `setTimeout(() => setShowConfetti(false), 3000);` | `src/hooks/useAchievementsSystem.tsx` |
| `staleTime: 60 * 60 * 1000, // 1 hour` | `src/hooks/useAlertConfigurations.ts` |
| `const diffHours = (Date.now() - date.getTime()) / (1000 * 60 * 60);` | `src/hooks/useAlertGrouping.ts` |
| `refetchInterval: 10 * 60 * 1000,` | `src/hooks/useCachedStats.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useCachedStats.ts` |
| `staleTime: 5 * 60 * 1000, // Cache por 5 minutos no client` | `src/hooks/useCachedStats.ts` |
| `.gte('last_active_at', subDays(new Date(), 1).toISOString()),` | `src/hooks/useDashboardStats.ts` |
| `const thirtyDaysAgo = subDays(new Date(), 30).toISOString();` | `src/hooks/useDashboardStats.ts` |
| `staleTime: 5 * 60 * 1000, // 5 minutes` | `src/hooks/useDeliveryHeatmapData.ts` |
| `const timer = setTimeout(() => { checkDevice(); }, 2000); // Small delay to ensure auth is complete` | `src/hooks/useDeviceDetection.ts` |
| `const last24h = new Date(now.getTime() - 24 * 60 * 60 * 1000);` | `src/hooks/useErrorLogs.ts` |
| `const last7d = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);` | `src/hooks/useErrorLogs.ts` |
| `const since = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useGeoSearch.ts` |
| `const timer = setTimeout(() => el.classList.remove('highlight-target'), 2600);` | `src/hooks/useHighlightScroll.ts` |
| `const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();` | `src/hooks/useJobQueue.ts` |
| `const vinteQuatroHorasAtras = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useJobQueue.ts` |
| `staleTime: 24 * 60 * 60_000,` | `src/hooks/useLalamove.ts` |
| `staleTime: 24 * 60 * 60_000, // 24h` | `src/hooks/useLalamove.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useLalamove.ts` |
| `const STATIC_IMAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000;` | `src/hooks/useMapbox.ts` |
| `const fresh = status && Date.now() - Date.parse(status.created_at) <= 48 * 60 * 60 * 1000` | `src/hooks/useMessaging.ts` |
| `const since = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useMessaging.ts` |
| `const OUTLIER_DE_ENTREGA_MS = 72 * 60 * 60 * 1000;` | `src/hooks/useMessagingMetrics.ts` |
| `const desde = new Date(Date.now() - dias * 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useMessagingMetrics.ts` |
| `const local = new Date(date.getTime() - 3 * 60 * 60_000);` | `src/hooks/useMessagingOrderVariables.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useOrderMessages.ts` |
| `const interval = setInterval(() => runAnalysis(true), 5 * 60 * 1000);` | `src/hooks/usePredictiveAnalysis.ts` |
| `supabase.from("driver_incidents").select("id, severity, created_at").eq("resolved", false).gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toIS …` | `src/hooks/usePredictiveAnalysis.ts` |
| `window.requestIdleCallback(carregar, { timeout: 2000 });` | `src/hooks/usePrefetch.ts` |
| `setTimeout(() => notification.close(), 10000);` | `src/hooks/usePushNotifications.ts` |
| `"1h": 60 * 60 * 1000,` | `src/hooks/useQueryTelemetry.ts` |
| `"24h": 24 * 60 * 60 * 1000,` | `src/hooks/useQueryTelemetry.ts` |
| `"6h": 6 * 60 * 60 * 1000,` | `src/hooks/useQueryTelemetry.ts` |
| `"7d": 7 * 24 * 60 * 60 * 1000,` | `src/hooks/useQueryTelemetry.ts` |
| `staleTime: 60 * 60 * 1000, // 1 hour` | `src/hooks/useRiskRules.ts` |
| `'1h': 60 * 60 * 1000,` | `src/hooks/useSLOMetrics.ts` |
| `'24h': 24 * 60 * 60 * 1000,` | `src/hooks/useSLOMetrics.ts` |
| `'30d': 30 * 24 * 60 * 60 * 1000,` | `src/hooks/useSLOMetrics.ts` |
| `'7d': 7 * 24 * 60 * 60 * 1000,` | `src/hooks/useSLOMetrics.ts` |
| `const hour = 60 * 60 * 1000;` | `src/hooks/useSLOMetrics.ts` |
| `setTimeout(() => notif.close(), 10000);` | `src/hooks/useSecurityPushNotifications.ts` |
| `const dayMs = 24 * 60 * 60 * 1000;` | `src/hooks/advancedReports/resumos.ts` |
| `const TIMEOUT = 2000;` | `src/integrations/supabase/previewAuthStorage.ts` |
| `const timeout = setTimeout(() => controller.abort(), 4000);` | `src/lib/cep.ts` |
| `export const TTL_RASCUNHO_MS = 12 * 60 * 60 * 1000;` | `src/lib/rascunhoPedido.ts` |
| `const threshold = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();` | `src/pages/AdminTelemetriaPage.tsx` |
| `setTimeout(() => { navigate('/'); }, 3000);` | `src/pages/ResetPasswordPage.tsx` |
| `return remaining > 0 && remaining < 30 * 60 * 1000; // within 30 min` | `src/pages/dashboard/useDashboardDerived.ts` |
| `const UM_DIA_MS = 24 * 60 * 60 * 1000;` | `src/pages/drivers/driverStats.ts` |
| `ORDER_TIMEOUT: 5,` | `src/types/lalamove.ts` |
| `const local = new Date(date.getTime() - 3 * 60 * 60_000);` | `supabase/functions/_shared/messaging/notify-driver.ts` |
| `export const REVOKE_AFTER_MS = 10 * 60 * 1000;` | `supabase/functions/geo-admin/rotation.ts` |
| `export const QUOTATION_TTL_MS = 5 * 60 * 1000;` | `supabase/functions/lalamove-api/cotacaoPersistida.ts` |
| `const QUOTATION_REVALIDATE_AFTER_MS = 4 * 60 * 1000;` | `supabase/functions/lalamove-api/index.ts` |
| `token_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),` | `supabase/functions/lalamove-uapi/index.ts` |
| `export const VERIFICATION_WINDOW_MS = 2 * 60 * 60 * 1000;` | `supabase/functions/lalamove-uapi/session-health.ts` |
| `export const WEBHOOK_FUTURE_TOLERANCE_MS = 5 * 60 * 1000; // relogio adiantado` | `supabase/functions/lalamove-webhook/index.ts` |
| `export const WEBHOOK_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 horas` | `supabase/functions/lalamove-webhook/index.ts` |
| `export const AGGREGATE_WINDOW_MS = 60 * 60 * 1000;` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `timeout: 60000,` | `supabase/functions/passkey-login/index.ts` |
| `return json(req, { challenge: pedido.challenge, rpId, origin, timeout: 60000 });` | `supabase/functions/passkey-register/index.ts` |
| `expires_at TIMESTAMP WITH TIME ZONE DEFAULT (now() + interval '24 hours'),` | `supabase/migrations/20251231131206_017e19aa-c6cc-438f-a6ac-b3ec6f486172.sql` |
| `IF v_lockout_duration > interval '15 minutes' THEN` | `supabase/migrations/20251231132341_0338fc6c-b0df-47d7-8654-d5a5f4795c13.sql` |
| `IF v_record IS NOT NULL AND v_record.first_attempt_at < now() - interval '24 hours' THEN` | `supabase/migrations/20251231132341_0338fc6c-b0df-47d7-8654-d5a5f4795c13.sql` |
| `IF v_record.first_attempt_at < now() - interval '24 hours' THEN` | `supabase/migrations/20251231132341_0338fc6c-b0df-47d7-8654-d5a5f4795c13.sql` |
| `v_lockout_duration := (30 * power(2, LEAST(v_new_count - 5, 5)))::integer * interval '1 second';` | `supabase/migrations/20251231132341_0338fc6c-b0df-47d7-8654-d5a5f4795c13.sql` |
| `v_lockout_duration := interval '15 minutes';` | `supabase/migrations/20251231132341_0338fc6c-b0df-47d7-8654-d5a5f4795c13.sql` |
| `AND last_attempt_at > now() - interval '1 hour';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `AND last_attempt_at > now() - interval '10 minutes';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `IF v_record IS NOT NULL AND v_record.first_attempt_at < now() - interval '24 hours' THEN` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `IF v_record.first_attempt_at < now() - interval '24 hours' THEN` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `VALUES (p_ip_address, 'Excesso de tentativas de login', now() + interval '1 hour')` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `WHERE is_permanent = false AND expires_at < now() - interval '1 day';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `WHERE last_attempt_at < now() - interval '7 days';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `expires_at = now() + interval '1 hour',` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `v_lockout_duration := interval '1 hour';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `v_lockout_duration := interval '1 minute';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `v_lockout_duration := interval '15 minutes';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `v_lockout_duration := interval '2 hours';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `v_lockout_duration := interval '30 minutes';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `v_lockout_duration := interval '5 minutes';` | `supabase/migrations/20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql` |
| `AND used_at < now() - interval '7 days';` | `supabase/migrations/20260109204611_493af21a-d985-4611-8287-e6f6b7d27b20.sql` |
| `IF NEW.expires_at > now() + interval '24 hours' THEN` | `supabase/migrations/20260109204611_493af21a-d985-4611-8287-e6f6b7d27b20.sql` |
| `NEW.expires_at := now() + interval '24 hours';` | `supabase/migrations/20260109204611_493af21a-d985-4611-8287-e6f6b7d27b20.sql` |
| `SET expires_at = now() - interval '1 second'` | `supabase/migrations/20260109204611_493af21a-d985-4611-8287-e6f6b7d27b20.sql` |
| `token_expires_at timestamptz NOT NULL DEFAULT (now() + interval '24 hours'),` | `supabase/migrations/20260315165451_86aebbac-da62-421e-b90c-59196d72b2da.sql` |
| `v_end date := (date_trunc('month', p_month) + interval '1 month')::date;` | `supabase/migrations/20260711192431_6df39da5-eab7-41bd-8d4e-f6f7ad4e777e.sql` |
| `v_end date := (date_trunc('month', p_month) + interval '1 month')::date;` | `supabase/migrations/20260712200453_da8e70b1-bf6a-4701-bb64-4a4c09f9c849.sql` |
| `v_end date := (date_trunc('month', p_month) + interval '1 month')::date;` | `supabase/migrations/20260715175652_9eec973e-6015-436e-aa33-91be0a504eb6.sql` |
| `AND a.created_at > now() - interval '24 hours'` | `supabase/migrations/20261121193000_fix_escalation_pipeline.sql` |
| `AND (t.route_computed_at IS NULL OR t.route_computed_at < now() - interval '5 minutes')` | `supabase/migrations/20261121194500_geo_jobs_scheduler.sql` |
| `AND t.last_updated > now() - interval '2 hours'` | `supabase/migrations/20261121194500_geo_jobs_scheduler.sql` |
| `OR t.route_computed_at < now() - interval '30 minutes'` | `supabase/migrations/20261121194500_geo_jobs_scheduler.sql` |
| `AND started_at < now() - interval '10 minutes'` | `supabase/migrations/20261122140000_fix_crons_dispatcher.sql` |
| `OR lr.refresh_completed_at < now() - interval '1 hour') AS is_stale,` | `supabase/migrations/20261123150000_cache_refresh_log_restaurado.sql` |
| `WHEN lr.refresh_completed_at < now() - interval '1 hour' THEN 'stale'` | `supabase/migrations/20261123150000_cache_refresh_log_restaurado.sql` |
| `AND started_at < now() - interval '10 minutes'` | `supabase/migrations/20261123160000_job_queue_processing_log.sql` |
| `AND day < (date_trunc('month', COALESCE(p_month, (now() AT TIME ZONE 'America/Sao_Paulo')::date)) + interval '1 month')::date;` | `supabase/migrations/20261126120000_messaging_foundation.sql` |
| `AND (t.route_computed_at IS NULL OR t.route_computed_at < now() - interval '5 minutes')` | `supabase/migrations/20261126130000_geo_jobs_freshness.sql` |
| `AND t.last_updated > now() - interval '2 hours'` | `supabase/migrations/20261126130000_geo_jobs_freshness.sql` |
| `OR t.route_computed_at < now() - interval '30 minutes'` | `supabase/migrations/20261126130000_geo_jobs_freshness.sql` |
| `expires_at timestamptz NOT NULL DEFAULT now() + interval '6 hours',` | `supabase/migrations/20261126140000_uapi_snapshot.sql` |
| `IF p_window > interval '6 hours' THEN` | `supabase/migrations/20261204130000_http_cron_health.sql` |
| `IF p_window IS NULL OR p_window <= interval '0 seconds' THEN` | `supabase/migrations/20261204130000_http_cron_health.sql` |
| `AND estimated_delivery - interval '10 minutes' <= p_now` | `supabase/migrations/20261206200000_sla_metrics_rpc.sql` |
| `AND (t.route_computed_at IS NULL OR t.route_computed_at < now() - interval '5 minutes')` | `supabase/migrations/20261208130000_fila_geo_prioridade_e_vazao.sql` |
| `AND started_at < now() - interval '10 minutes'` | `supabase/migrations/20261208130000_fila_geo_prioridade_e_vazao.sql` |
| `AND t.last_updated > now() - interval '2 hours'` | `supabase/migrations/20261208130000_fila_geo_prioridade_e_vazao.sql` |
| `OR t.route_computed_at < now() - interval '30 minutes'` | `supabase/migrations/20261208130000_fila_geo_prioridade_e_vazao.sql` |
| `ALTER TABLE public.mfa_sessions ALTER COLUMN expires_at SET DEFAULT (now() + interval '1 hour');` | `supabase/migrations/20261212090000_fix_mfa_sessions_contrato.sql` |
| `now() + interval '1 hour',` | `supabase/migrations/20261212090000_fix_mfa_sessions_contrato.sql` |
| `now() + interval '2 hours', now() + interval '2 hours', now(), 'COMPLETED'` | `supabase/migrations/20261217190000_backfill_delay_minutes_e_check.sql` |
| `VALUES (NULL, p_challenge, 'authentication', now() + interval '5 minutes', p_ip)` | `supabase/migrations/20261217234500_agenda_limpeza_desafio_passkey.sql` |
| `WHERE expires_at < now() - interval '1 hour';` | `supabase/migrations/20261217234500_agenda_limpeza_desafio_passkey.sql` |
| `VALUES (p_user_id, p_challenge, p_tipo, now() + interval '5 minutes', p_ip)` | `supabase/migrations/20261218090000_desafio_de_passkey_com_tipo_e_usuario.sql` |
| `DELETE FROM public.ui_navigation_events WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20261218191000_ui_navigation_events.sql` |
| `DELETE FROM public.web_vitals WHERE created_at < now() - interval '90 days';` | `supabase/migrations/20261219093000_web_vitals.sql` |
| `AND (t.route_computed_at IS NULL OR t.route_computed_at < now() - interval '5 minutes')` | `supabase/migrations/20261219104100_eta_refresh_a_cada_minuto.sql` |
| `AND t.last_updated > now() - interval '2 hours'` | `supabase/migrations/20261219104100_eta_refresh_a_cada_minuto.sql` |
| `OR t.route_computed_at < now() - interval '30 minutes'` | `supabase/migrations/20261219104100_eta_refresh_a_cada_minuto.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261220013000_barramento_kit_eventos.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261220013000_barramento_kit_eventos.sql` |
| `AND received_at < now() - interval '180 days'` | `supabase/migrations/20261220090000_webhook_events_retencao.sql` |
| `AND received_at < now() - interval '90 days'` | `supabase/migrations/20261220090000_webhook_events_retencao.sql` |
| `-- get_pending_escalations() (887 bytes) nao tem `interval '24 hours'` nem o` | `supabase/migrations/20261221090000_escalonamento_janela_24h.sql` |
| `AND a.created_at > now() - interval '24 hours'` | `supabase/migrations/20261221090000_escalonamento_janela_24h.sql` |
| `p_lookback interval DEFAULT interval '7 days'` | `supabase/migrations/20261221094000_cron_sync_lalamove_reconciliacao.sql` |
| `p_stale_after interval DEFAULT interval '1 hour',` | `supabase/migrations/20261221094000_cron_sync_lalamove_reconciliacao.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261224190000_barramento_kit_eventos_0201.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261224190000_barramento_kit_eventos_0201.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/migrations/20261226203000_barramento_kit_eventos_0230.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/migrations/20261226203000_barramento_kit_eventos_0230.sql` |
| `-- cleanup_old_login_attempts: DELETE FROM blocked_ips WHERE is_permanent = false AND expires_at < now() - interval '1 day';` | `supabase/migrations/20261226210000_pausa_rotinas_de_expurgo.sql` |
| `WHERE last_attempt_at < now() - interval '7 days';` | `supabase/migrations/20261226210000_pausa_rotinas_de_expurgo.sql` |
| `AND a.created_at > now() - interval '24 hours'` | `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql` |
| `AND started_at < now() - interval '10 minutes'` | `supabase/migrations/20261231140000_process_job_queue_stale_attempts.sql` |
| `AND a.created_at > now() - interval '24 hours'` | `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql` |
| `AND a.created_at > now() - interval '24 hours'` | `supabase/migrations/20270105090000_escalonamento_zapp_canais_unificados.sql` |
| `p_mais_antigo_que interval DEFAULT interval '7 days',` | `supabase/migrations/20270108090000_sync_404_encerra_pedido_ausente.sql` |
| `VALUES (NULL, p_challenge, 'authentication', now() + interval '5 minutes', p_ip)` | `supabase/migrations/20270109110000_limite_de_desafio_de_passkey.sql` |
| `WHERE expires_at < now() - interval '1 hour';` | `supabase/migrations/20270109110000_limite_de_desafio_de_passkey.sql` |
| `now() + interval '2 hours', now() + interval '2 hours', now(), 'COMPLETED'` | `supabase/migrations/20270109140000_backfill_delay_minutes.sql` |
| `or (e.status = 'enviando' and e.reservado_em < pg_catalog.now() - interval '5 minutes')` | `supabase/migrations/20270110026000_corrida_loggi_ponta_a_ponta.sql` |
| `else now() + least(power(2, greatest(e.tentativas, 1) - 1)::int, 32) * interval '1 minute' end,` | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `or (e.status = 'enviando' and e.reservado_em < now() - interval '5 minutes')` | `supabase/promo-tarefas/promo_eventos_modelo.sql` |
| `and (t.status not in ('done', 'cancelled') or t.updated_at > now() - interval '30 days')` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `c_abre constant interval := interval '8 hours'; -- 08:00` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `c_fecha constant interval := interval '18 hours'; -- 18:00` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `from (select d::date as dia from generate_series(v_ini::date, v_fim::date, interval '1 day') as d) g` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `from generate_series((t.prazo at time zone c_fuso)::date, v_hoje, interval '1 day') as d` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `return (v_desde + (v_resta * interval '1 hour')) at time zone c_fuso;` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `return p_agora + p_regra.prazo_horas_corridas * interval '1 hour';` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `return p_inicio + (p_horas * interval '1 hour');` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `v_espera interval[] := array[interval '30 seconds', interval '1 minute', interval '2 minutes', interval '4 minutes'];` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |
| `v_resta := p_horas * interval '1 hour';` | `supabase/promo-tarefas/promo_tarefas_modelo.sql` |

### H.3 Limites de paginação

| Limite | Arquivo |
|---|---|
| 50 | `src/components/orders/OrderGeoEvents.tsx` |
| 1 | `src/components/orders/orderDetail/useDriverEvaluation.ts` |
| 1 | `src/components/orders/orderDetail/useOrderDetailData.ts` |
| 1 | `src/components/webhooks/WebhookConfigPanel.tsx` |
| 5000 | `src/components/webhooks/WebhookSecurityPanel.tsx` |
| 1 | `src/hooks/healthChecks.ts` |
| 10 | `src/hooks/useAnalyticsData.ts` |
| 3 | `src/hooks/useCommandPaletteSearch.ts` |
| 5 | `src/hooks/useCommandPaletteSearch.ts` |
| 500 | `src/hooks/useContacts.ts` |
| 100 | `src/hooks/useDashboardStats.ts` |
| 5000 | `src/hooks/useDashboardStats.ts` |
| 0 | `src/hooks/useDeliveryMetrics.ts` |
| 1 | `src/hooks/useDriverEvaluations.ts` |
| 100 | `src/hooks/useDriverEvaluations.ts` |
| 10 | `src/hooks/useGeoAdmin.ts` |
| 1 | `src/hooks/useGeoSearch.ts` |
| 500 | `src/hooks/useGeoSearch.ts` |
| 1 | `src/hooks/useJobQueue.ts` |
| 500 | `src/hooks/useJobQueue.ts` |
| 10 | `src/hooks/useLalamoveUapi.ts` |
| 1 | `src/hooks/useMessaging.ts` |
| 200 | `src/hooks/useMessaging.ts` |
| 500 | `src/hooks/useMessaging.ts` |
| 60 | `src/hooks/useMessaging.ts` |
| 10 | `src/hooks/useNavegacaoRegressoes.ts` |
| 100 | `src/hooks/useNotificationHistory.ts` |
| 5000 | `src/hooks/useNotificationHistory.ts` |
| 100 | `src/hooks/usePredictiveAnalysis.ts` |
| 50 | `src/hooks/usePredictiveAnalysis.ts` |
| 500 | `src/hooks/useQueryTelemetry.ts` |
| 10000 | `src/hooks/useSLOMetrics.ts` |
| 1 | `src/hooks/useSystemHealth.ts` |
| 1 | `src/hooks/useUAPIImport.ts` |
| 200 | `src/hooks/useUserDevices.ts` |
| 5000 | `src/hooks/useWebhookSecurityMetrics.ts` |
| 20 | `src/services/alerts.ts` |
| 50 | `src/services/drivers.ts` |
| 500 | `src/services/evaluations.ts` |
| 1 | `supabase/functions/_shared/corridaEventos.ts` |
| 1 | `supabase/functions/_shared/messaging/auto-notices.ts` |
| 20 | `supabase/functions/_shared/messaging/auto-notices.ts` |
| 50 | `supabase/functions/_shared/messaging/auto-notices.ts` |
| 1 | `supabase/functions/_shared/messaging/notify-driver.ts` |
| 1 | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| 1000 | `supabase/functions/_shared/messaging/ops-alerts.ts` |
| 1 | `supabase/functions/check-driver-alerts/index.ts` |
| 50 | `supabase/functions/evaluate-driver/index.ts` |
| 3 | `supabase/functions/external-companies/index.ts` |
| 1 | `supabase/functions/health/index.ts` |
| 5 | `supabase/functions/job-worker/index.ts` |
| 9 | `supabase/functions/job-worker/index.ts` |
| 1 | `supabase/functions/lalamove-api/index.ts` |
| 1 | `supabase/functions/lalamove-token-refresh/index.ts` |
| 1 | `supabase/functions/lalamove-uapi/index.ts` |
| 1 | `supabase/functions/lalamove-webhook/gravacao.ts` |
| 1 | `supabase/functions/lalamove-webhook/index.ts` |
| 1 | `supabase/functions/password-reset-request/index.ts` |
| 20 | `supabase/functions/route-analyzer/index.ts` |
| 50 | `supabase/functions/test-notification/resolveDestino.ts` |
| 1 | `supabase/functions/test-notification/webhook.ts` |
| 200 | `supabase/functions/test-notification/webhook.ts` |
| 50 | `supabase/functions/zapp-callback/inbound-exec.ts` |
| 50 | `supabase/functions/zapp-callback/index.ts` |
| 1 | `supabase/functions/zapp-callback/ledger.ts` |

## I. Regras implícitas em mensagens de erro/validação

| Mensagem | Arquivo |
|---|---|
| ${caso.papel}: ${href} pediu  | `e2e/rbac-menu-por-papel.e2e.ts` |
| A barra de progresso de rota nao ficou ausente por 500 ms em 15 s. | `e2e/visual-navegacao.e2e.ts` |
| ${msg}: esperado ${JSON.stringify(b)} obtido ${JSON.stringify(a)} | `scripts/ai-context/cenarios.mjs` |
| Argumento desconhecido: ${arg} | `scripts/ci/a11y-button-name-ratchet.mjs` |
| Valor ausente para ${arg}. | `scripts/ci/a11y-button-name-ratchet.mjs` |
| ${metodo} ${caminho} -> ${r.status} | `scripts/ci/actions-kpi.mjs` |
| PR sem headRefName | `scripts/ci/branch-podaveis.mjs` |
| a lista de PRs abertas não é um array | `scripts/ci/branch-podaveis.mjs` |
| a lista de PRs abertas veio cheia (${dados.length} >= limite ${limite}); pode haver PR que não veio | `scripts/ci/branch-podaveis.mjs` |
| argumento inválido: ${chave} | `scripts/ci/branch-podaveis.mjs` |
| falta --${obrigatorio} | `scripts/ci/branch-podaveis.mjs` |
| getaddrinfo EAI_AGAIN | `scripts/ci/bump-toolchain.unit.mjs` |
| Argumento desconhecido: ${argv[index]} | `scripts/ci/bundle-budget.mjs` |
| asset referenciado no index.html nao existe: ${href} | `scripts/ci/bundle-budget.mjs` |
| Argumento desconhecido: ${argv[i]} | `scripts/ci/check-bundle-secrets.mjs` |
| Argumento desconhecido: ${arg} | `scripts/ci/check-camadas.mjs` |
| Valor ausente para ${arg}. | `scripts/ci/check-camadas.mjs` |
| baseline invalido ou com schema diferente de ${SCHEMA_BASELINE}: ${caminho} | `scripts/ci/check-edge-error-exposure.mjs` |
| ), { recursive: true });   mkdirSync(path.join(raiz,  | `scripts/ci/check-edge-error-exposure.unit.mjs` |
| Argumento desconhecido: ${arg} | `scripts/ci/check-i18n-parity.mjs` |
| Valor ausente para ${arg}. | `scripts/ci/check-i18n-parity.mjs` |
| comando nao encontrado no PATH: ${comando} | `scripts/ci/check-test-inventory.mjs` |
| comando nao encontrado no PATH: ${comando} | `scripts/ci/check-workflow-pins-resolvem.mjs` |
| não deveria consultar a rede | `scripts/ci/check-workflow-pins-resolvem.unit.mjs` |
| rede fora | `scripts/ci/check-workflow-pins-resolvem.unit.mjs` |
| fonte única de versões ausente ou ilegível em ${TOOLCHAIN_PATH}: ${error.message} | `scripts/ci/check-workflow-pins.mjs` |
| fonte única de versões incompleta em ${TOOLCHAIN_PATH}: falta a versão de  | `scripts/ci/check-workflow-pins.mjs` |
| fonte única de versões inválida em ${TOOLCHAIN_PATH}: precisa ser um objeto JSON | `scripts/ci/check-workflow-pins.mjs` |
| );   entrada.shaEsperado = sha256(entrada.yaml);   const problemas = compararContrato(entrada);   assert.ok(problemas.some((p) => p.startsWith( | `scripts/ci/contrato-zapp.unit.mjs` |
| Argumento desconhecido: ${arg} | `scripts/ci/edge-error-envelope-ratchet.mjs` |
| Valor ausente para ${arg}. | `scripts/ci/edge-error-envelope-ratchet.mjs` |
| comando nao encontrado no PATH: ${comando} | `scripts/ci/fila-merge.mjs` |
| sem rede | `scripts/ci/fila-merge.unit.mjs` |
| nao encontrei o import do zod no Deno em ${FONTE} — ajuste o gerador antes de seguir | `scripts/ci/gerar-esquemas-contrato.mjs` |
| Argumento desconhecido: ${argv[i]} | `scripts/ci/github-settings-guard.mjs` |
| GitHub API GET ${caminho} -> ${res.status}: ${await res.text()} | `scripts/ci/github-settings-guard.mjs` |
| TypeScript local nao encontrado em ${tscEntry}.  | `scripts/ci/implicit-any-ratchet.mjs` |
| tsc saiu com exit ${status} (falha de CLI, nao lista de diagnosticos): ${snippet(output)} | `scripts/ci/implicit-any-ratchet.mjs` |
| tsc saiu com exit ${status} com diagnostico GLOBAL (config/CLI quebrada), que nao e uma  | `scripts/ci/implicit-any-ratchet.mjs` |
| tsc saiu com exit ${status} sem nenhum diagnostico TypeScript reconhecivel  | `scripts/ci/implicit-any-ratchet.mjs` |
| ${label} falhou com exit ${result.status}: ${normalizeWhitespace(result.stderr)} | `scripts/ci/lint-ratchet.mjs` |
| --base nao combina com --staged. | `scripts/ci/lint-ratchet.mjs` |
| --base nao combina com --update-baseline. | `scripts/ci/lint-ratchet.mjs` |
| --staged nao combina com --update-baseline. | `scripts/ci/lint-ratchet.mjs` |
| Argumento desconhecido: ${argument} | `scripts/ci/lint-ratchet.mjs` |
| Baseline ESLint invalido ou com schema diferente de ${SCHEMA_VERSION}. | `scripts/ci/lint-ratchet.mjs` |
| ESLint falhou com exit ${result.status}: ${normalizeWhitespace(result.stderr)} | `scripts/ci/lint-ratchet.mjs` |
| ESLint local nao encontrado. Execute a instalacao das dependencias primeiro. | `scripts/ci/lint-ratchet.mjs` |
| ESLint nao produziu JSON valido: ${error.message} | `scripts/ci/lint-ratchet.mjs` |
| Entrada invalida no relatorio JSON do ESLint. | `scripts/ci/lint-ratchet.mjs` |
| Nao foi possivel ler ${description} em ${filePath}: ${error.message} | `scripts/ci/lint-ratchet.mjs` |
| O ESLint (serie major.minor) ou eslint.config.js mudou desde a geracao do baseline. Revise a mudanca e regenere o baseline. | `scripts/ci/lint-ratchet.mjs` |
| O relatorio do ESLint deve ser um array JSON. | `scripts/ci/lint-ratchet.mjs` |
| Valor ausente para ${argument}. | `scripts/ci/lint-ratchet.mjs` |
| comando nao encontrado no PATH: ${comando} | `scripts/ci/lint-ratchet.mjs` |
| comando nao encontrado no PATH: ${comando} | `scripts/ci/lint-ratchet.unit.mjs` |
| central directory corrompido | `scripts/ci/redigir-relatorio.mjs` |
| local header corrompido | `scripts/ci/redigir-relatorio.mjs` |
| metodo de compressao ${metodo} nao suportado | `scripts/ci/redigir-relatorio.mjs` |
| zip criptografado nao suportado | `scripts/ci/redigir-relatorio.mjs` |
| zip sem end of central directory | `scripts/ci/redigir-relatorio.mjs` |
| zip64 nao suportado | `scripts/ci/redigir-relatorio.mjs` |
| Argumento desconhecido: ${argument} | `scripts/ci/typecheck-ratchet.mjs` |
| Baseline de typecheck invalido ou com schema diferente de ${SCHEMA_VERSION}. | `scripts/ci/typecheck-ratchet.mjs` |
| Nao foi possivel ler ${description} em ${filePath}: ${error.message} | `scripts/ci/typecheck-ratchet.mjs` |
| TypeScript local nao encontrado. Execute a instalacao das dependencias primeiro. | `scripts/ci/typecheck-ratchet.mjs` |
| Valor ausente para ${argument}. | `scripts/ci/typecheck-ratchet.mjs` |
| tsc -b falhou com exit ${status}: ${normalizeWhitespace(output)} | `scripts/ci/typecheck-ratchet.mjs` |
| tsc -b saiu com exit ${status} sem nenhum diagnostico TypeScript parseavel  | `scripts/ci/typecheck-ratchet.mjs` |
| Target  | `scripts/ci/vercel-env-baseline.mjs` |
| nenhuma tabela reconhecida em  | `scripts/db-audit/catalog-from-types.mjs` |
| types.ts ausente ou ilegivel ( | `scripts/db-audit/catalog-from-types.mjs` |
| falha ao consultar schema_migrations via psql: ${lastStderr \|\|  | `scripts/db-audit/check-migration-drift.mjs` |
| falha ao consultar schema_migrations via psql: ${safe} | `scripts/db-audit/check-migration-drift.mjs` |
| diretorio inexistente:  | `scripts/db-audit/check-screen-permission-db-guards.mjs` |
| identidade versionada invalida ( | `scripts/db-audit/database-identity.mjs` |
| Invalid or unsupported PostgreSQL connection parameters (details omitted) | `scripts/db-audit/psql-environment.mjs` |
| Nenhum statement real encontrado no arquivo (so comentarios/vazio). | `scripts/db-audit/register-migration.mjs` |
| Nome de arquivo invalido (esperado NNNNNNNNNNNNNN_nome.sql): ${base} | `scripts/db-audit/register-migration.mjs` |
| psql falhou (exit ${err.status ??  | `scripts/db-audit/register-migration.mjs` |
| caminho de  | `scripts/db-audit/seguranca-processo.mjs` |
| comando nao encontrado no PATH:  | `scripts/db-audit/seguranca-processo.mjs` |
| --entrada exige o caminho do arquivo com a resposta do banco.sql | `scripts/inventario/gerar-banco.mjs` |
| Management API ${caminho} respondeu HTTP ${res.status} | `scripts/inventario/gerar-banco.mjs` |
| SUPABASE_PROJECT_REF=${ref} nao e o banco oficial (${PROJETO_OFICIAL}). | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao parece ser do banco oficial (${PROJETO_OFICIAL}): ledger com ${registros} registros e maior versao ${max};  | `scripts/inventario/gerar-banco.mjs` |
| a resposta nao traz resumo.ledger_versao_max/ledger_registros; rode o banco.sql atual. | `scripts/inventario/gerar-banco.mjs` |
| a saida tem algo com cara de credencial; nada foi gravado. Revise banco.sql. | `scripts/inventario/gerar-banco.mjs` |
| entrada sem as chaves: ${faltando.join( | `scripts/inventario/gerar-banco.mjs` |
| entrada sem tabelas | `scripts/inventario/gerar-banco.mjs` |
| format_version ${dado.format_version} desconhecido (esperado 1) | `scripts/inventario/gerar-banco.mjs` |
| sem --entrada e sem SUPABASE_ACCESS_TOKEN: nada para ler (veja o cabecalho do script). | `scripts/inventario/gerar-banco.mjs` |
| supabase/migrations/ sem arquivo .sql: nao da para conferir a origem da resposta. | `scripts/inventario/gerar-banco.mjs` |
| ripgrep (rg) falhou com exit ${status}; o inventário não foi gerado. | `scripts/inventario/gerar-repo.mjs` |
| ripgrep (rg) não encontrado; o inventário não pode ser gerado com segurança. | `scripts/inventario/gerar-repo.mjs` |
| build-service-worker: buildId vazio | `scripts/lib/build-service-worker.mjs` |
| build-service-worker: placeholder  | `scripts/lib/build-service-worker.mjs` |
| caminho de  | `scripts/lib/seguranca-processo.mjs` |
| comando nao encontrado no PATH:  | `scripts/lib/seguranca-processo.mjs` |
| A cotacao  | `scripts/n8n/gerar-workflows.py` |
| Cotacao  | `scripts/n8n/gerar-workflows.py` |
| Cotacao nao encontrada em lalamove_quotations ( | `scripts/n8n/gerar-workflows.py` |
| Cotacao sem quotationId:  | `scripts/n8n/gerar-workflows.py` |
| Evento sem orderId:  | `scripts/n8n/gerar-workflows.py` |
| Falha ao buscar o pedido na Lalamove:  | `scripts/n8n/gerar-workflows.py` |
| Geocode coleta falhou:  | `scripts/n8n/gerar-workflows.py` |
| Geocode entrega falhou:  | `scripts/n8n/gerar-workflows.py` |
| Informe quotation_id (saida do F01) ou pedido_referencia | `scripts/n8n/gerar-workflows.py` |
| Lalamove recusou a cotacao:  | `scripts/n8n/gerar-workflows.py` |
| Lalamove recusou o pedido:  | `scripts/n8n/gerar-workflows.py` |
| Sem orderId na resposta da edge:  | `scripts/n8n/gerar-workflows.py` |
| Sem quotationId:  | `scripts/n8n/gerar-workflows.py` |
| Variavel N8N_API_KEY nao configurada em Settings > Variables | `scripts/n8n/gerar-workflows.py` |
| Variavel SUPABASE_SERVICE_ROLE_KEY nao configurada em Settings > Variables | `scripts/n8n/gerar-workflows.py` |
| end_coleta obrigatorio | `scripts/n8n/gerar-workflows.py` |
| end_entrega obrigatorio | `scripts/n8n/gerar-workflows.py` |
| n8n nao devolveu id para  | `scripts/n8n/gerar-workflows.py` |
| orderId obrigatorio (saida do F02 ou do evento) | `scripts/n8n/gerar-workflows.py` |
| tel_coleta obrigatorio (DDD + numero, ex.: 11999998888) | `scripts/n8n/gerar-workflows.py` |
| tel_coleta obrigatorio para criar o pedido (ex.: +5511999998888) | `scripts/n8n/gerar-workflows.py` |
| tel_dest obrigatorio para criar o pedido (ex.: +5511999998888) | `scripts/n8n/gerar-workflows.py` |
| bloco ${abre} sem fechamento | `scripts/qa/contraste-auditores.unit.mjs` |
| --${t} ausente (${tema}) | `scripts/qa/contraste-busca.mjs` |
| highlightClassName padrão não encontrado em highlight-match.tsx | `scripts/qa/contraste-busca.mjs` |
| opacidade inválida no destaque: ${fundo[2]} | `scripts/qa/contraste-busca.mjs` |
| receita do destaque sem text-/bg- reconhecível:  | `scripts/qa/contraste-busca.mjs` |
| ${arquivo}/${nome}: opacidade inválida | `scripts/qa/contraste-tokens.mjs` |
| --${t} ausente (${theme}) | `scripts/qa/contraste-tokens.mjs` |
| --${t} ausente (${theme}, ${r.arquivo}/${r.nome}) | `scripts/qa/contraste-tokens.mjs` |
| bloco ${seletor} ausente | `scripts/qa/contraste-tokens.mjs` |
| bloco ${seletor} sem fechamento | `scripts/qa/contraste-tokens.mjs` |
| bloco variant não encontrado em ${arquivo} | `scripts/qa/contraste-tokens.mjs` |
| nenhuma variante lida em ${arquivo} | `scripts/qa/contraste-tokens.mjs` |
| Corpo nao suportado para a acao  | `scripts/qa/carga/comum.js` |
| Defina CONFIRMO_DESCARTIVEL=1 para confirmar que BASE_URL e um ambiente descartavel (nao producao). | `scripts/qa/carga/comum.js` |
| PERFIL invalido:  | `scripts/qa/carga/comum.js` |
| Variaveis obrigatorias ausentes: ${faltando.join( | `scripts/qa/carga/comum.js` |
| O teste offline não permite consultas ao banco | `scripts/supabase_snapshot/test_snapshot.py` |
| banco indisponível na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| catálogo indisponível na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| permission denied for schema auth | `scripts/supabase_snapshot/test_snapshot.py` |
| relation  | `scripts/supabase_snapshot/test_snapshot.py` |
| statement timeout simulado | `scripts/supabase_snapshot/test_snapshot.py` |
| view removida depois da consulta ao catálogo | `scripts/supabase_snapshot/test_snapshot.py` |
| view sem permissão na fixture | `scripts/supabase_snapshot/test_snapshot.py` |
| ${pathname} -> ${res.status} ${text.slice(0, 300)} | `scripts/uapi-collector/collect.mjs` |
| playwright nao encontrado; defina PLAYWRIGHT_ROOT | `scripts/uapi-collector/collect.mjs` |
| bloco <Route element={<AppLayout />}> nao encontrado em src/App.tsx | `scripts/ui-audit/layout-guard.mjs` |
| nenhuma pagina do AppLayout resolvida — auditoria incompleta | `scripts/ui-audit/layout-guard.mjs` |
| redirecionado para /auth — STORAGE_STATE expirado ou invalido | `scripts/ui-audit/width-regression.mjs` |
| ${kind} HTTP ${res.status} | `scripts/vercel/verify-release-targets.mjs` |
| ${kind} respondeu ${res.status} com a protecao de acesso do Vercel — use --bypass-token | `scripts/vercel/verify-release-targets.mjs` |
| ${kind} sem resposta | `scripts/vercel/verify-release-targets.mjs` |
| ${name} deve ser inteiro entre ${min} e ${max} | `scripts/vercel/verify-release-targets.mjs` |
| --from-dist fora do repositorio | `scripts/vercel/verify-release-targets.mjs` |
| --from-dist: ${rel} nao existe (rode o build antes) | `scripts/vercel/verify-release-targets.mjs` |
| --target deve ser um de: ${Object.keys(TARGETS).join( | `scripts/vercel/verify-release-targets.mjs` |
| SPA content-type inesperado: ${ct \|\|  | `scripts/vercel/verify-release-targets.mjs` |
| argumento desconhecido: --${match[1]} | `scripts/vercel/verify-release-targets.mjs` |
| argumento invalido: ${item} | `scripts/vercel/verify-release-targets.mjs` |
| argumento repetido: --${match[1]} | `scripts/vercel/verify-release-targets.mjs` |
| entry invalido em ${origem}:  | `scripts/vercel/verify-release-targets.mjs` |
| nenhum /assets/*.js encontrado em ${origem} | `scripts/vercel/verify-release-targets.mjs` |
| no ar ainda esta ${servido}; esperado ${expectedEntry} | `scripts/vercel/verify-release-targets.mjs` |
| use --expected-entry OU --from-dist, nao os dois | `scripts/vercel/verify-release-targets.mjs` |
| fetch failed | `scripts/vercel/verify-release-targets.unit.mjs` |
| Rota sem pagina registrada em PAGINAS: ${nome} | `src/App.tsx` |
| : return  | `src/components/CommandPaletteEnhanced.tsx` |
| : return Bell;     case  | `src/components/CommandPaletteEnhanced.tsx` |
|  className= | `src/components/RouteLoadingGuard.tsx` |
|                  className= | `src/components/admin/telemetry/ContractVersionUsagePanel.tsx` |
| >           <AlertCircle aria-hidden= | `src/components/auth/ProtectedRoute.tsx` |
| Nao foi possivel ler o CSV | `src/components/contacts/ImportContactsDialog.tsx` |
| Nenhum pedido selecionado possui contato de fornecedor. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| Nenhum pedido selecionado tem link de rastreamento oficial. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| Nenhum telefone válido no lote. Pedidos sem telefone: ${semTelefone}. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| Não foi possível copiar: permissão de clipboard negada. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| Telefone inválido para o pedido ${rotulo}. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| >       <div className= | `src/components/dashboard/CardBoundary.tsx` |
| Falha ao resgatar o cupom. | `src/components/lalamove/UapiCouponsPanel.tsx` |
| Informe o código do cupom. | `src/components/lalamove/UapiCouponsPanel.tsx` |
| Importou ${r.totalImported} pedidos com ${r.errors.length} aviso(s). | `src/components/lalamove/UapiImportHistoricoCard.tsx` |
| Informe um número de páginas entre 1 e 2000. | `src/components/lalamove/UapiImportHistoricoCard.tsx` |
| Alerta registrado no painel, mas a notificação não saiu. | `src/components/map/MapHUD.tsx` |
| Não foi possível disparar o alerta crítico. | `src/components/map/MapHUD.tsx` |
| Erro ao Carregar | `src/components/map/MapSettingsPanel.tsx` |
| Erro ao Salvar | `src/components/map/MapSettingsPanel.tsx` |
| Não foi possível enviar a notificação | `src/components/notifications/SoundSettingsPanel.tsx` |
| ,     label:  | `src/components/notifications/notificationTypes.ts` |
| Endereço encontrado sem coordenada — selecione outro resultado ou marque o ponto no mapa. | `src/components/orders/AddressAutocomplete.tsx` |
| Endereço localizado com precisão aproximada — confira o ponto no mapa antes de salvar. | `src/components/orders/AddressAutocomplete.tsx` |
| Não foi possível buscar os detalhes deste endereço. Tente novamente. | `src/components/orders/AddressAutocomplete.tsx` |
|  className= | `src/components/orders/CepQuickFill.tsx` |
| Erro ao buscar corrida | `src/components/orders/FetchOrderDialog.tsx` |
| Arquivo tem ${totalBeforeLimit} IDs; serao importados os primeiros ${CSV_MAX_ROWS}. | `src/components/orders/ImportCSVDialog.tsx` |
| Erro ao ler CSV | `src/components/orders/ImportCSVDialog.tsx` |
| Nenhuma coluna de ID reconhecida no CSV | `src/components/orders/ImportCSVDialog.tsx` |
| Erro ao reenviar aviso | `src/components/orders/OrderGeoEvents.tsx` |
| >{approachEtaValidation.error}</p>             )}           </div>         </div>         <div className= | `src/components/orders/newOrder/GuardianSection.tsx` |
| >{approachRadiusValidation.error}</p>             )}           </div>           <div className= | `src/components/orders/newOrder/GuardianSection.tsx` |
| >               Servidor rejeitou este número: {serverFieldError.message}             </p>           )}         </div>       </div>       <div className= | `src/components/orders/newOrder/RecipientSection.tsx` |
| >               Servidor rejeitou este número: {serverFieldError.message}             </p>           )}         </div>       </div>       <div className= | `src/components/orders/newOrder/SenderSection.tsx` |
| A cotação venceu | `src/components/orders/newOrder/useOrderSubmission.ts` |
| O preço da cotação mudou | `src/components/orders/newOrder/useOrderSubmission.ts` |
| Resposta inválida da cotação | `src/components/orders/newOrder/useOrderSubmission.ts` |
| >           <p className= | `src/components/orders/orderDetail/DeliveryCodesSection.tsx` |
| Não foi possível copiar | `src/components/orders/orderDetail/DeliveryCodesSection.tsx` |
| >           {c.editCheck.error}         </p>       )}        <div className= | `src/components/orders/orderDetail/EditOrderBox.tsx` |
| Telefone do fornecedor nao e um celular valido — nao da para abrir o WhatsApp. | `src/components/orders/orderDetail/GuardianIntelligenceSection.tsx` |
| Telefone do fornecedor nao e um numero valido — nao da para abrir a central. | `src/components/orders/orderDetail/GuardianIntelligenceSection.tsx` |
| Erro ao analisar pedido com IA | `src/components/orders/orderDetail/OrderAiAnalysisBox.tsx` |
| Não foi possível copiar o link | `src/components/orders/orderDetail/OrderDetailHeader.tsx` |
| Erro na Avaliação | `src/components/orders/orderDetail/useDriverEvaluation.ts` |
| Erro ao adicionar bonus | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| Erro ao cancelar | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| Erro ao editar pedido | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| Erro ao trocar motorista | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| Pedido cancelado na Lalamove, mas nao foi gravado aqui | `src/components/orders/orderDetail/useOrderActionsController.ts` |
|  className={cn(alertVariants({ variant }), className)} {...props} /> )); Alert.displayName =  | `src/components/ui/alert.tsx` |
| useHints must be used within a HintProvider | `src/components/ui/contextual-hints.tsx` |
| >       <CardContent className= | `src/components/ui/data-error-banner.tsx` |
|  className= | `src/components/ui/form-field.tsx` |
| Erro ao desfazer | `src/components/ui/undo-toast.tsx` |
| Erro ao desfazer ação | `src/components/ui/undo-toast.tsx` |
| Erro ao executar ação | `src/components/ui/undo-toast.tsx` |
|  className= | `src/components/webhooks/WebhookConfigPanel.tsx` |
| Falha ao registrar a URL do webhook | `src/components/webhooks/WebhookConfigPanel.tsx` |
| Falha no autoteste de assinatura | `src/components/webhooks/WebhookConfigPanel.tsx` |
| Nao foi possivel copiar a URL | `src/components/webhooks/WebhookConfigPanel.tsx` |
| O webhook respondeu HTTP ${resultado.webhookStatus ??  | `src/components/webhooks/WebhookConfigPanel.tsx` |
| Falha ao exportar rejeições | `src/components/webhooks/WebhookSecurityPanel.tsx` |
| : { v1: newDeviceAlertV1, v2: newDeviceAlertV2 },    | `src/contracts/schemas.generated.ts` |
| useAchievementsSystem must be used within AchievementsProvider | `src/hooks/useAchievementsSystem.tsx` |
| Outra pessoa alterou esta configuração | `src/hooks/useAlertConfigurations.ts` |
| Erro ao carregar configurações | `src/hooks/useAlertSettings.ts` |
| Esta solicitacao ja foi decidida por outro usuario. | `src/hooks/useApprovalActions.ts` |
| Falha ao adicionar à blacklist. | `src/hooks/useApprovalActions.ts` |
| Falha ao adicionar à whitelist. | `src/hooks/useApprovalActions.ts` |
| Falha ao aprovar o motorista. A solicitação continua na fila; tente novamente. | `src/hooks/useApprovalActions.ts` |
| Falha ao rejeitar o motorista. A solicitação continua na fila; tente novamente. | `src/hooks/useApprovalActions.ts` |
| useAuth must be used within an AuthProvider | `src/hooks/useAuth.tsx` |
| Erro ao atualizar cache | `src/hooks/useCacheViews.ts` |
| , title: alert.title, subtitle: alert.message?.substring(0, 50), badge: { label: alert.severity, variant: alert.severity ===  | `src/hooks/useCommandPaletteSearch.ts` |
| Usuário não autenticado | `src/hooks/useContacts.ts` |
| Contagem por dia maior que a do periodo: limites de fuso inconsistentes | `src/hooks/useDeliveryMetrics.ts` |
| Aprovação Manual Necessária | `src/hooks/useDriverEvaluations.ts` |
| Falha ao registrar avaliação. | `src/hooks/useDriverEvaluations.ts` |
| Motorista Bloqueado | `src/hooks/useDriverEvaluations.ts` |
| Failed to fetch stats | `src/hooks/useErrorLogs.ts` |
| Nenhum log foi excluido (sem permissao ou ja removido). | `src/hooks/useErrorLogs.ts` |
| Aprovação Manual Necessária | `src/hooks/useEvaluateDriver.ts` |
| Erro na Avaliação | `src/hooks/useEvaluateDriver.ts` |
| Motorista Bloqueado | `src/hooks/useEvaluateDriver.ts` |
| Resposta inesperada do avaliador de motoristas — avalie novamente ou verifique o status do motorista. | `src/hooks/useEvaluateDriver.ts` |
| Erro ao desfazer ação | `src/hooks/useGlobalUndo.tsx` |
| Falha ao atualizar incidente. | `src/hooks/useIncidents.ts` |
| Falha ao registrar incidente. | `src/hooks/useIncidents.ts` |
| Falha ao resolver incidente. | `src/hooks/useIncidents.ts` |
| Challenge não iniciado | `src/hooks/useMFA.ts` |
| Código inválido: ${error.message} | `src/hooks/useMFA.ts` |
| Erro ao criar challenge: ${error.message} | `src/hooks/useMFA.ts` |
| Erro ao desabilitar MFA: ${error.message} | `src/hooks/useMFA.ts` |
| Erro ao iniciar MFA: ${error.message} | `src/hooks/useMFA.ts` |
| Factor ID não encontrado | `src/hooks/useMFA.ts` |
| Nenhum fator MFA verificado | `src/hooks/useMFA.ts` |
| User not authenticated | `src/hooks/useMapSettings.ts` |
| Resposta invalida de test-notification | `src/hooks/useMessaging.ts` |
| Telefone incompleto | `src/hooks/useMessaging.ts` |
| ] \| null; }  /**  * Etapa 138 do plano de mensageria: a timeline passa a ler o ledger  * ( | `src/hooks/useNotificationHistory.ts` |
| Erro ao aprovar:  | `src/hooks/usePasswordResetActions.ts` |
| Erro ao rejeitar:  | `src/hooks/usePasswordResetActions.ts` |
| Esta solicitação expirou e não pode mais ser aprovada. | `src/hooks/usePasswordResetActions.ts` |
| Esta solicitação já foi revisada. | `src/hooks/usePasswordResetActions.ts` |
| ) {         window.location.href =  | `src/hooks/usePushNotifications.ts` |
| ,         ...data,       },     });   }, []);    return {     isSupported,     permission,     settings,     isEnabled: settings.enabled && permission ===  | `src/hooks/usePushNotifications.ts` |
| ,         priority: config.priority,         severity,         notificationType:  | `src/hooks/usePushNotifications.ts` |
| :       return  | `src/hooks/usePushNotifications.ts` |
| Telemetry fetch failed: ${error.message} | `src/hooks/useQueryTelemetry.ts` |
| Erro ao bloquear IP: ${error.message} | `src/hooks/useRateLimiting.ts` |
| Erro ao desbloquear IP: ${error.message} | `src/hooks/useRateLimiting.ts` |
| Erro: ${error.message} | `src/hooks/useRateLimiting.ts` |
| ${icon} ${alert.title} | `src/hooks/useRealtimeSubscriptions.ts` |
| );           const pushSettings = getPushSettings();           const hasPermission = getNotificationPermission() ===  | `src/hooks/useRealtimeSubscriptions.ts` |
| ,                   alertId: alert.id,                   priority: alert.severity ===  | `src/hooks/useRealtimeSubscriptions.ts` |
| ⚠️ Nova Aprovação: ${driverName} | `src/hooks/useRealtimeSubscriptions.ts` |
| 🚨 Aprovação Urgente: ${driverName} | `src/hooks/useRealtimeSubscriptions.ts` |
| Erro: ${error.message} | `src/hooks/useRole.ts` |
| Erro ao solicitar permissão de notificação | `src/hooks/useSecurityPushNotifications.ts` |
| Permissão de notificação negada. Ative nas configurações do navegador. | `src/hooks/useSecurityPushNotifications.ts` |
| Seu navegador não suporta notificações push | `src/hooks/useSecurityPushNotifications.ts` |
| Resposta invalida de send-manual-message | `src/hooks/useSendManualMessage.ts` |
| ;       const gravada = await OfflineSyncManager.getInstance().enqueue({         type:  | `src/hooks/useServiceWorker.ts` |
| Sem conexão | `src/hooks/useServiceWorker.ts` |
| ,   HIGH:  | `src/hooks/useSoundSettings.ts` |
| ,   URGENT:  | `src/hooks/useSoundSettings.ts` |
| , label:  | `src/hooks/useSoundSettings.ts` |
| Erro ao testar notificação | `src/hooks/useTestNotification.ts` |
| Teste executado | `src/hooks/useTestNotification.ts` |
| Erro: ${error.message} | `src/hooks/useUserDevices.ts` |
| Autenticacao cancelada pelo usuario | `src/hooks/useWebAuthn.ts` |
| … +253 linhas — lista completa em `context.json` | |

## J. Controle de acesso no código (checagens de perfil/permissão)

| Valor comparado | Arquivo |
|---|---|
| `assistant` | `src/components/dashboard/AIRouteChatbot.tsx` |
| `user` | `src/components/dashboard/AIRouteChatbot.tsx` |
| `operator` | `src/components/layout/HeaderNotifications.tsx` |
| `granted` | `src/components/notifications/NotificationPreferences.tsx` |
| `denied` | `src/components/notifications/PushNotificationSettings.tsx` |
| `option` | `src/components/ui/accessible-card.tsx` |
| `role` | `src/hooks/useContextualHints.ts` |
| `admin` | `src/hooks/usePermissions.ts` |
| `manager` | `src/hooks/usePermissions.ts` |
| `permissionName` | `src/hooks/usePermissions.ts` |
| `role` | `src/hooks/usePermissions.ts` |
| `granted` | `src/hooks/usePushNotifications.ts` |
| `role` | `src/hooks/useRole.ts` |
| `granted` | `src/hooks/useSecurityPushNotifications.ts` |
| `null` | `src/lib/icones-lucide.tsx` |
| `admin` | `src/lib/roles.ts` |
| `role` | `src/lib/roles.ts` |
| `operator` | `src/pages/DashboardRedesigned.tsx` |
| `admin` | `src/pages/DriversPage.tsx` |
| `manager` | `src/pages/DriversPage.tsx` |
| `admin` | `src/pages/PermissionsPage.tsx` |
| `manager` | `src/pages/PermissionsPage.tsx` |
| `operator` | `src/pages/PermissionsPage.tsx` |
| `permission` | `src/pages/PermissionsPage.tsx` |
| `role` | `src/pages/PermissionsPage.tsx` |
| `admin` | `src/pages/ProfilePage.tsx` |
| `selectedRole` | `src/pages/RolesPage.tsx` |
| `granted` | `src/pages/UserPreferencesPage.tsx` |
| `claimRole` | `supabase/functions/_shared/auth.ts` |
| `service_role` | `supabase/functions/_shared/auth.ts` |
| `string` | `supabase/functions/_shared/auth.ts` |
| `driver` | `supabase/functions/_shared/messaging/dispatch.ts` |
| `driver` | `supabase/functions/_shared/messaging/router.ts` |
| `role` | `supabase/functions/_shared/messaging/router.ts` |
| `service_role` | `supabase/functions/geo-admin/index.ts` |
| `service_role` | `supabase/functions/geo-gateway/rate-limit.ts` |
| `true` | `supabase/functions/mcp-query/index.ts` |
| `service_role` | `supabase/functions/route-analyzer/gate.ts` |
| `service_role` | `supabase/functions/send-notification/escalation.ts` |
| `delivery_contact` | `supabase/functions/send-notification/index.ts` |
| `string` | `supabase/functions/send-notification/recipients.ts` |
| `service_role` | `supabase/functions/simulate-driver-movement/index.ts` |
| `admin` | `supabase/migrations/20260813125422_795480be_mcp_helpers_2.sql` |
| `admin` | `supabase/migrations/20261219140000_webhook_status_de_job.sql` |
| `admin` | `supabase/migrations/20261230140000_pedido_arquiva_em_vez_de_apagar.sql` |
| `manager` | `supabase/migrations/20261230140000_pedido_arquiva_em_vez_de_apagar.sql` |
| `admin` | `supabase/migrations/20270110170000_nada_de_dado_de_pessoa_se_apaga.sql` |

## K. Testes como especificação (4831 testes em 600 arquivos — nomes completos em `context.json`)

| Arquivo | Testes | Exemplos do que o sistema DEVE fazer |
|---|---|---|
| `scripts/db-audit/check-migration-drift.test.mjs` | 76 | aceita migration com nome e SQL equivalentes no ledger · aceita registro legado sem name/statements, sem inventar evidencia · fixa arquivo legado por hash sem chamar seus bytes de conteudo historico · name-and-file-pinned falha para arquivo/nome alterado ou SQL recuperado no ledger … |
| `supabase/functions/_shared/promo-tarefas/contrato.test.ts` | 75 | o registro tem os 97 contratos da espinha e dos acrescimos · cada contrato diz quem e o dono e para quem vai · tipo ou versao sem contrato registrado levanta erro (nunca passa calado) · pedido.criado com todos os ids e aprovado … |
| `supabase/functions/_shared/contract.test.ts` | 72 | formato único de erro: estrutura consistente · [${name}] payload válido é aceito (v1) · [${name}] corpo vazio é aceito (contrato de corpo opcional) · [${name}] corpo que não é objeto retorna 422 no formato único … |
| `supabase/functions/_shared/channels/zapp.test.ts` | 47 | zapp: envia POST com Bearer, número só com dígitos e corpo JSON · zapp: omite instance quando ausente · zapp: destinatário vazio não chama a API · zapp: erro HTTP devolve status e trecho do corpo … |
| `src/components/ui/__tests__/data-refresh-indicator.test.tsx` | 34 | DataRefreshIndicator · minimal: mostra tempo relativo quando nao ha erro nem refresh · minimal: mostra Erro quando error e informado · minimal: mostra Atualizando... durante refresh … |
| `src/lib/lalamoveUapiPayload.test.ts` | 34 | uapiData · desembrulha o payload cru da UAPI · continua aceitando o envelope do proxy externo legado · devolve undefined quando a UAPI recusa a chamada … |
| `src/lib/__tests__/lalamoveOrderEdit.test.ts` | 33 | normalizeOrderStatus · mapeia aliases legados para o enum canônico · devolve null para valores desconhecidos · isTerminalStatus … |
| `src/components/map/__tests__/markerFactories.test.ts` | 31 | markerFactories · createClusterMarkerElement · escala tamanho logaritmicamente e usa cor crítica quando há criticos · renderiza badges por tipo de veículo ordenados por volume … |
| `supabase/functions/_shared/promo-tarefas/horasUteis.test.ts` | 30 | somarDiasUteis / subtrairDiasUteis: fim de semana não conta: sexta + 1 = segunda; sábado + 1 = segunda · somarDiasUteis / subtrairDiasUteis: feriado no meio da semana é pulado · somarDiasUteis / subtrairDiasUteis: feriado na sexta + na segunda: quinta + 1 = terça · somarDiasUteis / subtrairDiasUteis: virada de ano: 31/12 + 1 = 02/01 com 01/01 feriado … |
| `src/types/__tests__/types.test.ts` | 29 | Type Contracts - Order · deve aceitar todas as propriedades obrigatórias · deve aceitar propriedades opcionais · deve validar todos os OrderStatus … |
| `supabase/functions/lalamove-webhook/security.test.ts` | 29 | [HMAC] FAIL-CLOSED: secret ausente rejeita mesmo com assinatura válida presente · [HMAC] assinatura correta é aceita · [HMAC] assinatura incorreta é rejeitada · [HMAC] prefixo sha256= e caixa alta são normalizados … |
| `src/components/ui/__tests__/sparkline.test.tsx` | 28 | Sparkline · nao renderiza com menos de 2 pontos · renderiza svg com aria-label de tendencia de queda · renderiza aria-label de tendencia de alta … |
| `supabase/functions/_shared/promo-tarefas/contrato.endpoints.test.ts` | 28 | tarefas-api válido: listar e atualizar passam, com resposta de forma fixa · tarefas-api válido: desde_seq ausente, negativo ou texto vira 0 (como sempre foi) · tarefas-api válido: chave fora do contrato é descartada, não recusada · tarefas-api: acao ausente, null, tipo errado, vazia ou desconhecida → 422 acao_desconhecida … |
| `src/components/orders/newOrder/__tests__/newOrderSections.test.tsx` | 27 | newOrder/constantes · toLocalInputValue devolve o formato aceito por datetime-local · vehicleTypesForCity só devolve serviços da praça, com peso e cobertura · vehicleTypesForCity mostra as dimensões do veículo com a exceção da cidade … |
| `supabase/functions/job-worker/eta-delay.test.ts` | 27 | ETA_DELAY: agendado no passado e ETA de 45 min emite o alerta · ETA_DELAY: chegada dentro da tolerancia de 15 min nao gera alerta · ETA_DELAY: pedido sem scheduled_at nao tem referencia de atraso · ETA_DELAY: pedido encerrado nao atrasa … |
| `supabase/functions/zapp-callback/payload.test.ts` | 27 | unwrapPayload desembrulha data e aceita raiz plana · message.status valido vira escrita de status · message.status com status desconhecido e ignorado sem perder id · status em maiuscula e normalizado … |
| `src/hooks/advancedReports/__tests__/resumos.test.ts` | 26 | buildFilterOptions · lista valores únicos ignorando nulos · buildPredicate · sem filtros aceita tudo … |
| `supabase/functions/_shared/messaging/dispatch.test.ts` | 26 | etapa 145: modo sombra decide o canal e nao envia nada · etapa 88: a rota do banco define a ordem (cancelamento sai por SMS) · etapa 108: outros eventos continuam parando no primeiro canal que deu certo · etapa 88: whatsapp desligado no kill switch sobra o SMS … |
| `src/components/ui/__tests__/undo-toast.test.tsx` | 25 | useUndoableAction · executa a acao e expoe resultado e canUndo · usa titulo customizado e duracao do toast · limpa canUndo depois do timeout … |
| `src/lib/__tests__/exportUtils.test.ts` | 25 | exportToCSV · não deve fazer nada com array vazio · deve gerar CSV com headers corretos · deve escapar valores com vírgula … |
| `src/pages/advancedReports/__tests__/reportsSections.test.tsx` | 25 | fmtCurrency · formata em reais e trata valor zero · StatsCards · KpiCard mostra rótulo, valor e dica … |
| `supabase/functions/_shared/promo-tarefas/envelope.test.ts` | 25 | lerChaves: vazio nao devolve chave nenhuma (fail-closed) · lerChaves: formato v1 (texto e virgula) continua valendo · lerChaves: JSON com nomes · lerChaves: JSON por sistema vira sistema.nome … |
| `src/pages/alert-configurations/AlertConfigCard.test.tsx` | 23 | AlertConfigCard — eventos geo (etapa 72) · mostra rótulo em PT-BR para os 8 tipos geo, não o alert_type cru · renderiza o preview com os valores de exemplo, sem deixar {{ }} no texto · preserva variável desconhecida no preview em vez de apagar … |
| `supabase/functions/_shared/messaging/inbound-actions.test.ts` | 23 | etapa 114: confirmacao carimba o pedido e abre evento de rastreio · etapa 112: pedido encerrado nao carimba confirmacao, vai para o operador · etapa 112: pedido cancelado tambem fecha a correlacao · etapa 112: pedido rejeitado ou expirado tambem fecha a correlacao … |
| `supabase/functions/lalamove-gateway/route.test.ts` | 23 | nenhuma ação do cliente cai em 400 por ser desconhecida · uapi.getStatus ( · testConnection ( · uapi.getOrders ( … |
| `supabase/functions/zapp-callback/inbound-exec.test.ts` | 23 | etapa 114: coleta carimba o pedido e grava evento de rastreio · etapa 114: carimbo nao sobrescreve o que ja aconteceu · etapa 114: problema vira incidente do motorista · etapa 110: resposta do M10 grava o motivo no pedido … |
| `src/components/admin/telemetry/__tests__/AdminTelemetriaPage.test.tsx` | 22 | AdminTelemetriaPage · renders page header · renders stat cards · renders filter controls … |
| `src/components/auth/ProtectedRoute.test.tsx` | 22 | ProtectedRoute · não renderiza o filho enquanto o AAL está carregando (loadingAAL true) · renderiza o filho quando tudo carrega e não exige verificação MFA · redireciona para /mfa-verify quando requireMFA e needsMFAVerification … |
| `src/services/__tests__/navigationTelemetry.test.ts` | 22 | navigationTelemetry (etapas 166/167) · nao envia nada na primeira tela: guarda no buffer · envia o lote depois de 5 s · envia ao juntar 10 eventos sem esperar os 5 s … |
| `supabase/functions/geo-gateway/mapbox.test.ts` | 22 | autocomplete: Search Box suggest normalizado, sessão exigida, units=0 (sessão conta no gateway) · placeDetails: retrieve → endereço com componentes, precisão exact, routable_point, não retível · geocode: temporário vs permanent decide sku e retainable; structured input vira parâmetros v6 · route: Directions driving-traffic, polyline6 decodificada, legs … |
| `supabase/functions/zapp-callback/security.test.ts` | 22 | parseSignatureHeader le t e v1 · parseSignatureHeader aceita espacos e ordem invertida · parseSignatureHeader rejeita header ausente ou malformado · timingSafeEqual compara conteudo e tamanho … |
| `src/__tests__/e426-botoes-sem-efeito.test.tsx` | 21 | E010: solicitar acesso · sem destino configurado o botao nao aparece · com destino configurado o link usa o endereco · E012: atalhos e painel seguem o papel … |
| `supabase/functions/_shared/auth.test.ts` | 21 | user_metadata.role nao promove ninguem (escalonamento por updateUser) · papel com expires_at vencido nao libera a edge (item 861) · papel com expires_at no futuro continua liberando (item 861) · admin reconhecido por user_roles mesmo sem claim de papel … |
| `src/components/ui/__tests__/accessible-card.test.tsx` | 20 | AccessibleCard · renderiza como article quando nao ha onClick · renderiza como button focavel quando ha onClick · dispara onClick ao clicar … |
| `src/hooks/useGeoSearch.test.tsx` | 20 | useAddressSearchBox · busca sugestÃµes com action autocomplete e session_token · isError fica true quando a busca de sugestÃµes falha (ex.: 429) · retrieve manda o mesmo session_token do autocomplete e depois renova para a prÃ³xima sessÃ£o … |
| `src/lib/__tests__/roles.test.ts` | 20 | roleHierarchy · admin > manager > operator > viewer · ROLE_ORDER é a sequência crescente dos papéis · roleLevel … |
| `src/utils/__tests__/timeUtils.test.ts` | 20 | getElapsedTime · deve calcular segundos corretamente · deve calcular minutos corretamente · deve calcular horas corretamente … |
| `supabase/functions/_shared/messaging/auto-notices.test.ts` | 20 | M6: pedido de 2 paradas nao gera aviso de proxima parada · M6: multi-parada com parada em aberto gera aviso · M6: multi-parada sem parada em aberto nao gera aviso · M11: avisa uma vez o pedido agendado dentro de 30 min … |
| `supabase/functions/_shared/messaging/router.test.ts` | 20 | etapa 88: ORDER_CANCELLED para o motorista sai por whatsapp e cai para sms · etapa 88: evento ou papel sem rota nao envia nada · etapa 88: rota desabilitada devolve lista vazia (desligado e desligado) · etapa 88: resolveChannels nao devolve a referencia interna do catalogo … |
| `supabase/functions/_shared/promo-tarefas/chaveNegocio.test.ts` | 20 | todo formato declarado no registro é legível por este módulo · os 4 formatos do plano estão declarados nos tipos certos · formato mal escrito é recusado, não compilado em silêncio · {ciclo} e {k} só aceitam número; {id} aceita uuid e código … |
| `src/components/orders/AddressAutocomplete.test.tsx` | 19 | AddressAutocomplete — estados de falha (etapa 40) · 429 mostra  · erro sem status (rede) tem mensagem distinta do 429 · sem resultado e sem falha sugere incluir número ou CEP … |
| `src/components/orders/csvImport.test.ts` | 19 | detectIdColumn · nao adivinha a primeira coluna quando nada e reconhecido · reconhece os cabecalhos do projeto · extractOrderIds … |
| `src/components/orders/orderDetail/__tests__/orderDetailSections.test.tsx` | 19 | OrderDetailHeader · mostra o id interno e o id Lalamove · cai para o id Lalamove no titulo quando nao ha id interno · sem link de rastreio nao aparece o botao Rastrear … |
| `supabase/functions/external-db-bridge/index.test.ts` | 19 | classifySeverity: error takes priority · classifySeverity: very_slow threshold at 8000ms · classifySeverity: slow threshold at 3000ms · classifySeverity: normal for fast queries … |
| `src/components/admin/telemetry/__tests__/TelemetryCharts.test.tsx` | 18 | TelemetryCharts · renders nothing when rows are empty · renders charts when rows have data · groups by table correctly … |
| `src/components/map/__tests__/mapLayers.test.ts` | 18 | setupMapLayers · adiciona sources e layers de zonas de risco, heatmap e geofence · adiciona a camada de tráfego somente quando showTraffic=true · é idempotente: não recria sources já existentes … |
| `src/lib/lalamoveValidation.test.ts` | 18 | validateScheduleAt · aceita string vazia como imediato · rejeita data inválida · rejeita %s minutos à frente (< 30) … |
| `src/test/e167-saidas-sem-dado-pessoal.test.tsx` | 18 | E167 — relatorio avancado · CSV, Excel, JSON e PDF saem sem nome, telefone, documento, endereco nem texto digitado · regiao tirada do endereco sai no arquivo so como estado · E167 — demais arquivos e copias … |
| `supabase/functions/_shared/phone.test.ts` | 18 | normaliza celular com máscara · normaliza celular já com DDI · normaliza celular cru e remove zero de discagem · normaliza telefone fixo de 10 dígitos … |
| `supabase/functions/zapp-callback/ledger.test.ts` | 18 | status delivered atualiza a linha e grava delivered_at · status atrasado nao regride o ledger · status de mensagem desconhecida nao inventa linha · status failed grava failed_at e o codigo do erro … |
| `supabase/functions/lalamove-api/coordinates.test.ts` | 17 | stopsCoords converte as coordenadas string da Lalamove em numero · stopsCoords preserva a ordem das paradas (indice = stop_index) · stopsCoords anula 0,0 — placeholder que a Lalamove rejeita · stopsCoords anula coordenada invalida em vez de gravar NaN … |
| `supabase/functions/lalamove-webhook/orderStatusUpdate.test.ts` | 17 | etapa 093: em pedido pendente a atribuicao grava MATCHED e a linha do historico · etapa 093: troca de motorista em pedido vivo vira linha de historico, sem regredir status · etapa 093: DRIVER_ASSIGNED atrasado NAO rebaixa pedido concluido · etapa 093: pedido inexistente nao vira escrita fantasma … |
| `scripts/db-audit/register-migration.test.mjs` | 16 | splitStatements respects dollar-quoted function bodies (does not split on internal semicolons) · splitStatements strips line comments but preserves them inside dollar-quoted bodies · buildInsertSql picks a dollar-quote tag that does not collide with the statement body · parseMigrationFile rejects a filename that does not match the version_name.sql convention … |
| `src/components/dashboard/__tests__/OrdersTable.test.tsx` | 16 | OrdersTable - rotulo de status · mostra  · mantem os rotulos que ja existiam · OrdersTable - icone do veiculo … |
| `src/components/map/__tests__/googleLayers.test.ts` | 16 | toGooglePath (etapa 77) · converte expected_route em path do Google · devolve path vazio para rota ausente ou corrompida (nunca Polyline quebrada) · buildTrailPath (etapa 77) … |
| `src/hooks/__tests__/useRecentOrders.test.ts` | 16 | useRecentOrders · deve buscar e mapear pedidos corretamente · deve calcular paginação corretamente · deve lidar com driver null … |
| `src/lib/__tests__/lalamoveCatalogCities.test.ts` | 16 | matriz servico x cidade (conferida com a API real) · Curitiba oferece exatamente os 6 servicos que a API lista · Sao Paulo oferece os 14 servicos · LALAGOFOUR existe so em RIO e SAO (nao em BHZ/CWB) … |
| `src/lib/__tests__/orderSearch.test.ts` | 16 | escapeFilterValue · entrega o termo entre aspas, unico valor para o PostgREST · escapa o que fecha a aspa ou o escape · mantem texto comum intacto … |
| `supabase/functions/geo-gateway/resolver.test.ts` | 16 | primário configurado é escolhido; Google sem chave cai para fallback Mapbox · orçamento estourado: fallback usável assume; sem fallback → 429 · off → 503 com mensagem clara; fallback cobre função que o primário não tem · auto: escolhe quem tem cota grátis; empate → mapbox; sem cota → o primeiro usável … |
| `scripts/db-audit/check-grants-fresh.test.mjs` | 15 | aceita baselines identicas · ignora mudanca so em metadados (generated_at/note/how_to_regenerate) · falha quando um grant novo aparece no banco (anon_execute) · falha quando um grant e removido do banco (anon_table_select) … |
| `scripts/db-audit/check-manifest-fresh.test.mjs` | 15 | aceita manifesto identico apesar da ordem e do generated_at · detecta objeto novo na secao  · detecta alteracao de default pelo hash · detecta constraint removida do banco … |
| `src/components/ui/__tests__/pull-to-refresh.test.tsx` | 15 | PullToRefresh · renderiza o conteudo · nao mostra indicador antes de puxar · mostra texto de puxar ao iniciar o gesto … |
| `src/hooks/useAnalyticsData.test.ts` | 15 | useAnalyticsData — recorte por status · conta em andamento e pendentes pelo vocabulario unico · analyticsChange (A-059) · nao devolve variacao inventada: sem base de comparacao = null … |
| `src/hooks/__tests__/useContractVersionUsage.trend.test.ts` | 15 | detectTrend — alerta de reversão de uso v1 · marca amostra insuficiente com menos de 4 pontos válidos · não alerta quando a proporção está descendo · não alerta quando a proporção é estável em zero … |
| `src/hooks/__tests__/useMapSettings.test.ts` | 15 | useMapSettings Persistence · should load default values initially · should update state when setters are called · should load settings from supabase for a specific context (driver/delivery) … |
| `src/hooks/__tests__/useNavigationHistory.test.tsx` | 15 | useNavigationHistory (UX-012 / UX-021) · empilha as rotas visitadas e expoe a anterior · REPLACE troca a tela atual sem criar nivel novo · ignora navegacao repetida para a mesma rota … |
| `src/lib/format.test.ts` | 15 | formatCurrency · usa a moeda do dado, nao BRL fixo · cai para BRL quando a moeda nao vem · trata nulo e invalido como zero … |
| `src/lib/ipValidation.test.ts` | 15 | isValidIpv6 · aceita o exemplo do proprio formulario e outras formas abreviadas · recusa endereco invalido · validateIpOrCidr … |
| `src/lib/utils.test.ts` | 15 | deve combinar classes simples · deve lidar com valores undefined · deve lidar com valores null · deve lidar com condicionais … |
| `src/lib/__tests__/lalamoveReasons.test.ts` | 15 | motivos canônicos Lalamove · todo motivo tem rótulo PT-BR (nenhum fallback para o código) · não há códigos duplicados dentro de cada lista · as opções de UI espelham exatamente o contrato … |
| `src/lib/__tests__/lalamoveTimeline.test.ts` | 15 | normalizeOrderStatus · mapeia aliases legados e UAPI · retorna null para valores inválidos · buildOrderTimeline … |
| `src/routes/__tests__/route-config.test.ts` | 15 | route-config e a fonte unica das rotas (UX-001 / UX-005 / UX-041) · toda rota interna do App.tsx tem entrada no route-config · o breadcrumb nao diverge do rotulo do menu · toda secao usada tem estilo em sectionConfig … |
| `supabase/functions/_shared/messaging/ops-alerts.test.ts` | 15 | 129: teto avisa em 80% e estoura em 100% · 129: 80% do teto vira alerta com o mes no metadata · 129: estouro do teto vira alerta critico e nao repete se ja esta aberto · 129: sem leitura de custo nao inventa alerta de teto … |
| `supabase/functions/geo-gateway/google.test.ts` | 15 | autocomplete: Places API (New) normalizado; sessionToken passado; units=0 com sessão · autocomplete: sem session_token conta units=1 (sem sessão paga) · placeDetails: componentes mapeados (número/rua/bairro sublocality_level_1/cidade/UF/CEP), retainable=true · geocode: ROOFTOP vira precisão exact; structured monta address_line1+city+state+postal_code … |
| `supabase/functions/lalamove-webhook/replayWindow.test.ts` | 15 | [AI-B20] a janela e de 24 h, nao de 5 min · [AI-B20] relogio adiantado tolera 5 min e recusa alem disso · [AI-B20] retentativa de 2 h continua aceita · [AI-B20] a fronteira de 24 h e respeitada nos dois lados … |
| `scripts/db-audit/check-realtime-subscriptions.test.mjs` | 14 | extracts direct channel and shared-hook subscriptions from TypeScript · fails closed for dynamic schemas and object spreads · resolves const event aliases and bracket/bound on calls · resolves imported wrapper aliases and namespaces … |
| `src/components/map/hooks/__tests__/useMapMarkers.test.ts` | 14 | useMapMarkers · cria um marker por veículo quando o mapa está vivo · não cria markers enquanto o loading do mapa é true · não toca em mapa destruído (regressão do appendChild no StrictMode) … |
| `src/hooks/__tests__/useLoginLockout.test.ts` | 14 | useLoginLockout · deve mapear checkLockout corretamente · deve retornar fallback no erro de checkLockout · deve mapear recordFailedAttempt corretamente … |
| `src/lib/edge-error.test.ts` | 14 | parseEdgeError · lê o formato único de erro do body do FunctionsHttpError · retorna null para erro que não é FunctionsHttpError · retorna null quando o body não traz nem  … |
| `src/lib/money.test.ts` | 14 | sumCents · soma valores sem perder centavo · acumula 1000 parcelas de 0,01 exatamente em 10,00 · ignora nulos e negativos ja tratados pelo chamador … |
| `src/lib/__tests__/atalhosFila.test.ts` | 14 | decidirAtalhoFila (UX-133) · mapeia as quatro teclas · nao depende de caixa · ignora outra tecla … |
| `src/lib/__tests__/shortcuts.test.ts` | 14 | registro de atalhos (etapa 133) · o registro de producao esta valido · detecta a mesma combinacao registrada duas vezes · detecta o mesmo id registrado duas vezes … |
| `supabase/functions/_shared/networkGuard.test.ts` | 14 | clientIp: pega o primeiro elemento de x-forwarded-for · clientIp: prefere cf-connecting-ip ao x-forwarded-for · clientIp: sem cabecalho devolve null (nao inventa IP) · clientCountry: XX e T1 (desconhecido do Cloudflare) viram null … |
| `supabase/functions/_shared/orderStatus.test.ts` | 14 | mapLalamoveStatus: DELIVERING vira ON_GOING (nao um terceiro nome) · mapLalamoveStatus: desconhecido devolve null em vez de  · decideTransition: evento atrasado nao reabre pedido entregue · decideTransition: cancelado nao volta para em transito … |
| `supabase/functions/_shared/messaging/inbound.test.ts` | 14 | etapa 113: id da opcao tem prioridade sobre qualquer palavra · etapa 113: digito escolhe a opcao oferecida no envio · etapa 113: digito sem mapa de opcoes nao vira escolha · etapa 113: variacoes de chegada caem na mesma intencao … |
| `supabase/functions/_shared/messaging/notify-driver.test.ts` | 14 | etapa 86: pedido vira variaveis do catalogo · etapa 86: pedido incompleto nao inventa valor nem placeholder vazio · etapa 86: pedido sem uuid nao consulta nada · motorista desconhecido nao gera mensagem … |
| `supabase/functions/geo-gateway/error-monitor.test.ts` | 14 | shouldAlert: taxa abaixo do limite não dispara · shouldAlert: taxa exatamente no limite não dispara (é > 5%, não >=) · shouldAlert: taxa acima do limite dispara · shouldAlert: amostra pequena não dispara mesmo com 100% de erro … |
| `scripts/db-audit/database-identity.test.mjs` | 13 | fingerprint versionado corresponde ao projeto oficial documentado · extrai project-ref do host direto sem depender de senha · extrai project-ref do usuario do pooler · rejeita host parecido que nao e Supabase Cloud … |
| `src/components/alerts/__tests__/alertsSections.test.tsx` | 13 | AlertsHeader · dispara a ação global de marcar todos como lidos · desabilita  · AlertsStatsCards … |
| `src/hooks/__tests__/useMFA.test.ts` | 13 | useMFA - auditoria (etapa 096) · registra a sessao MFA no enrollment apos o verify · registra a sessao MFA no login apos o verify · nao registra nada quando o verify falha … |
| `src/hooks/__tests__/useRegistroDeNavegacao.test.tsx` | 13 | useRegistroDeNavegacao (etapas 166/167) · registra a primeira tela como deep-link · registra origem, destino, via e tempo na troca de tela · consome a marca: a tela seguinte sem marca fica como programatico … |
| `src/lib/__tests__/activeDeliveries.test.ts` | 13 | fonte unica de active_tracking (etapa 229) · duas assinaturas simultaneas fazem uma unica consulta · o hook do mapa consome a fonte em vez de abrir a sua propria consulta · a consulta traz coordenadas de coleta/entrega para o mapa desenhar a rota … |
| `src/lib/__tests__/zappWeb.test.ts` | 13 | zappBaseUrl · usa o endereço de produção quando VITE_ZAPP_URL não está definida · toZappConversaUrl · monta a rota da inbox com a chave do contato … |
| `supabase/functions/_shared/template.test.ts` | 13 | renderTemplate: substitui as variaveis do template PT-BR de coleta · renderTemplate: placeholder sem valor e preservado, nunca vira undefined · renderTemplate: null e string vazia tambem preservam o placeholder · renderTemplate: aceita espacos dentro das chaves … |
| `supabase/functions/_shared/promo-tarefas/versionamento.test.ts` | 13 | lerData: só AAAA-MM-DD de calendário vira data; o resto some (env mal escrita não vira cabeçalho) · lerModoEnvelope: v1 (padrão), v2 e transicao; qualquer outra coisa é v1 · cabeçalhos: Deprecation @epoch (RFC 9745), Sunset em data HTTP (RFC 8594), datas mais cedo vencem · registro: a marca vale só para a versão marcada; a v2 e os outros tipos seguem em dia … |
| `supabase/functions/lalamove-api/geocode-fallback.test.ts` | 13 | geocodeAddress devolve coordenada e place_id do gateway · geocodeAddress marca revisao quando o endereco nao tem numero · geocodeAddress marca revisao com precisao baixa · geocodeAddress nao marca revisao com precisao exact e numero … |
| `supabase/functions/lalamove-webhook/replay.test.ts` | 13 | [idempotencia] o mesmo corpo entregue duas vezes gera a mesma chave · [idempotencia] qualquer byte diferente muda a chave · [idempotencia] a chave e SHA-256 em hexadecimal (64 chars) · [idempotencia] corpo vazio e aceito e tem chave estavel … |
| `src/hooks/jobQueueButtons.test.ts` | 12 | Fila de Jobs nao confirma acao que nao aconteceu (M-085) · nao existe mais botao de deletar que nao apaga nada · o botao do topo recarrega, nao  · o retry real continua existindo … |
| `src/hooks/useMessaging.test.ts` | 12 | summarizeChannelHealth · sem mensagens no periodo devolve sem_dados · so entregas libera o canal · falha com entrega no periodo vira atencao e mostra o ultimo erro … |
| `src/hooks/__tests__/useDirtyTracker.test.tsx` | 12 | useDirtyTracker (UX-127) · nao marca sujo quando o valor e igual ao inicial · marca sujo quando um campo muda · volta a limpo quando o valor retorna ao inicial (reset do form) … |
| `src/hooks/__tests__/usePendingApprovals.test.ts` | 12 | usePendingApprovals · deve buscar e mapear aprovações pendentes · deve lidar com driver e order null · deve propagar erro do supabase … |
| `src/lib/phone.test.ts` | 12 | validateBrazilianPhone — casos válidos · aceita %s (nacional cru) · aceita 55 sem + como código do país · validateBrazilianPhone — rejeições … |
| `src/lib/__tests__/helloWeb.test.ts` | 12 | helloBaseUrl · cai no endereco de producao sem VITE_HELLO_URL · toHelloChamadaUrl · monta a rota da central so com os digitos do E.164 … |
| `src/lib/__tests__/lalamoveCanonical.test.ts` | 12 | lalamoveCatalog · cobre os 14 serviceTypes oficiais · valida type guards · aplica dimensões diferentes por cidade em TRUCK330 … |
| `src/pages/mapsSettings/__tests__/geoComponents.test.tsx` | 12 | GeoFunctionMatrix · mostra esqueleto enquanto carrega · lista as funções com provedor titular e reserva · sem permissão de escrita desabilita os seletores … |
| `supabase/functions/_shared/channels/sms.test.ts` | 12 | toGsm7 remove acento para nao pagar 2 segmentos · smsSegments conta 160 no primeiro e 153 nos seguintes · composeSmsText corta no espaco e sinaliza truncamento · composeSmsText nao trunca mensagem curta … |
| `supabase/functions/job-worker/eta-cadence.test.ts` | 12 | nunca medido: nao pula (primeira medicao sempre acontece) · ETA na janela de aproximacao sempre mede, mesmo recem-medido e parado · ETA 15 (fronteira) ainda mede; 16 ja entra na regra de custo · motorista andou mais de 300 m: mede mesmo com ETA alto … |
| `supabase/functions/lalamove-token-refresh/snapshot-watchdog.test.ts` | 12 | [watchdog] coleta recente mantém o painel servido e sem alerta · [watchdog] fronteira de 120 min ainda é considerada saudável · [watchdog] 121 min já alerta: é o que evita carteira congelada em silêncio · [watchdog] snapshot vazio alerta mesmo sem data … |
| `supabase/functions/lalamove-webhook/gravacao.test.ts` | 12 | passo repetivel: falha passageira lanca, permanente e sucesso seguem · passo que so registra nunca lanca · leitura do pedido que falha pede reenvio, menos em posicao do motorista · marcacao de processado insiste e, se nao der, devolve false sem lancar … |
| `supabase/functions/passkey-login/verify.test.ts` | 12 | assercao valida autentica o dono da credencial e consome o challenge · assinatura adulterada e 401 e nada e consumido · credencial de outra chave nao autentica (assinatura de terceiro) · origin diferente e 401 (cerimonia de outro site) … |
| `supabase/functions/send-notification/static-map.test.ts` | 12 | só as aproximações levam imagem · markers na ordem coleta → entrega → motorista, com rota quando há 2+ pontos · rota de um ponto só não vira path (path exige 2) · sem nenhum ponto não gera request (Google exige center/markers/path) … |
| `scripts/db-audit/psql-environment.test.mjs` | 11 | separates URI parameters, preserves TLS and hides credentials in private temporary passfile · cleans the exact temporary password file on child failure · IPv6, escaped usernames/databases and empty password preserve libpq semantics · rejects URI overrides/ambiguous options: ${query.split( … |
| `src/__tests__/contraste-alto.test.ts` | 11 | alto contraste pedido pelo sistema (etapa 135) · o tema define tokens reforcados para prefers-contrast: more · o modo manual e o pedido do SO usam os mesmos valores (uma verdade so) · claro: %s sobre %s chega a 7:1 … |
| `src/components/map/hooks/useMapMarkers.route-cleanup.test.ts` | 11 | removeRouteLayer · remove a camada ANTES da source (o Mapbox recusa a ordem inversa) · nao explode quando o estilo ja trocou e nada existe · engole o erro quando o estilo esta no meio de uma troca … |
| `src/hooks/useSLOAvailability.test.ts` | 11 | availabilityPercent (A-044) · nunca fica negativo nem passa de 100, mesmo com mais falhas que requisicoes · calcula o percentual simples · sem requisicoes e 100 (nada falhou) … |
| `src/hooks/__tests__/themeSettings.test.ts` | 11 | etapa 243 — migracao da chave legada · le o objeto de theme-settings (mode + schedule), nao a string · JSON corrompido na chave legada cai para a chave global · sem nada salvo comeca em auto … |
| `src/hooks/__tests__/useAccessibilitySettings.test.tsx` | 11 | applyAccessibility na abertura do app (QA-154) · aplica o que esta salvo sem a tela de preferencias montada · sem nada salvo cai no padrao (animacao segue o sistema, sem contraste extra) · voltar para motion auto limpa o atributo que o CSS le … |
| `src/lib/geo-gateway.test.ts` | 11 | countMapLoad · chama geo-gateway com a action count-map-load e o provider informado · nunca lança quando invoke retorna error (telemetria best-effort) · nunca lança quando invoke rejeita (ex.: rede fora) … |
| `src/lib/orderErrors.test.ts` | 11 | parseOrderError · identifica telefone do remetente (guard server) · identifica telefone do destinatário e captura o índice · mapeia INVALID_PHONE_NUMBER da API Lalamove … |
| `src/lib/__tests__/uapiErrors.test.ts` | 11 | uapiErrors · traduz os códigos da família de cupons (qp) · cataloga os códigos de survey (40125/40126) como informativos, sem tratar como falha · marca 10007 e 10001 como falhas críticas de autenticação … |
| `src/lib/__tests__/uiChannel.test.ts` | 11 | uiChannel (item 509) · entrega o evento publicado a quem assina · para de entregar depois de cancelar a assinatura · ignora mensagem com formato desconhecido … |
| `supabase/functions/_shared/promo-tarefas/assinatura.compativel.test.ts` | 11 | dialeto do kit: carimbo + corpo · dialeto do corpo só passa no modo transicao · aceita hex cru, sem o prefixo sha256= · recusa corpo alterado nos dois dialetos … |
| `supabase/functions/geo-admin/rotation.test.ts` | 11 | tokenKind separa segredo, publico e temporario · kindOfListedToken usa  · tokenFingerprint nao expoe o valor: prefixo, sufixo e tamanho · tokenFingerprint aguenta valor curto e vazio sem estourar … |
| `supabase/functions/lalamove-uapi/import-history.test.ts` | 11 | [historico] ids de veiculo confirmados viram service_type · [historico] veiculo sem id confirmado nao inventa service_type · [historico] teto de paginas cobre os 7.740 pedidos do plano · [historico] cursor ausente comeca do inicio sem reimportacao … |
| `supabase/functions/send-notification/message-id.test.ts` | 11 | etapa 89: mesmo evento devolve o mesmo id (idempotência) · etapa 89: telefone com máscara não muda o id · etapa 89: eventos diferentes geram ids diferentes · etapa 89: papéis diferentes no mesmo telefone geram ids diferentes … |
| `supabase/functions/test-notification/webhook.test.ts` | 11 | URL sai de alert_configurations pelo alertType, nao do corpo · configuracao sem URL devolve null (edge cai no fallback do corpo) · falha de leitura e sinalizada (edge para, nao usa o corpo) · URL configurada no alerta sempre vence o corpo … |
| `scripts/db-audit/seguranca-processo.test.mjs` | 10 | resolverExecutavel devolve caminho absoluto existente igual ao do shell · resolverExecutavel lanca para comando inexistente · estaDentro aceita a raiz e subpastas · estaDentro recusa  … |
| `scripts/lib/seguranca-processo.test.mjs` | 10 | resolverExecutavel devolve caminho absoluto existente igual ao do shell · resolverExecutavel lanca para comando inexistente · estaDentro aceita a raiz e subpastas · estaDentro recusa  … |
| `src/components/layout/sidebar-config.test.ts` | 10 | buildVisibleCategories · admin enxerga todos os itens cadastrados · viewer nao recebe item nem categoria que exige admin ou manager · manager enxerga itens de manager e nao os de admin … |
| `src/components/map/hooks/__tests__/useTrackingData.test.ts` | 10 | useTrackingData · faz o fetch inicial e popula trackingData/allTrackingData · filtra por tipo de veículo · filtra por status STOPPED … |
| `src/hooks/__tests__/useApprovalActions.test.tsx` | 10 | etapa 094: decisao da fila de aprovacao · aprovar so afeta a solicitacao ainda pendente · sem segundo fator a tela avisa que falta o 2FA em vez de  · E018: falha comum em %s aparece na tela … |
| `src/hooks/__tests__/useDeliveryMetrics.test.ts` | 10 | useDeliveryMetrics · deve calcular métricas de entrega corretamente · conta como pendente tambem QUOTED, ASSIGNING_DRIVER e DELIVERING · deve retornar zeros sem dados … |
| `src/hooks/__tests__/useRegionResolver.test.ts` | 10 | coordKey · arredonda para 3 casas decimais (~110m) · agrupa coordenadas muito próximas na mesma chave · gera chaves distintas para pontos distantes … |
| `src/hooks/__tests__/useSearchParamsState.test.tsx` | 10 | useSearchParamsState (item 659) · le o valor da URL quando ele e valido · cai no padrao quando a URL nao traz o parametro · cai no padrao quando o valor da URL nao esta na lista de validos … |
| `src/hooks/__tests__/useSidebarCounts.test.ts` | 10 | badgeCount (M-066) · devolve a contagem real quando a consulta deu certo · zero real continua sendo zero, nao vira  · falha na consulta nao vira zero: o badge some … |
| `src/lib/roleAssignment.test.ts` | 10 | roleAssignment · aceita UUID canonico e recusa texto livre · explica cada motivo de recusa em PT-BR · normaliza o que foi colado … |
| `src/lib/writeGuard.test.ts` | 10 | exigirLinhasGravadas · passa quando a mutacao devolveu ao menos uma linha · lanca SemPermissaoError quando a RLS negou (0 linhas) · trata data nulo como negacao, nao como sucesso … |
| `src/lib/__tests__/lalamoveSpecialRequests.parity.test.ts` | 10 | matriz de special requests: tela x edge · cobre exatamente as serviceTypes do catálogo · é idêntica, código por código, em todos os veículos · não contém os códigos inventados da matriz antiga da edge … |
| `src/lib/__tests__/previewHosts.test.ts` | 10 | isPreviewHost · reconhece localhost e 127.0.0.1 · reconhece host exato de preview sem distinguir maiuscula · reconhece sufixo de preview … |
| `src/pages/MessagingSettingsPage.test.tsx` | 10 | MessagingSettingsPage (etapas 141-151 do plano de mensageria) · mostra carregamento enquanto a configuracao nao chegou · erro de leitura mostra o motivo e o botao de tentar novamente · config salva lista os bloqueios que impedem o envio real … |
| `supabase/functions/_shared/guardian-freshness.test.ts` | 10 | tracking atualizado agora conta como fresco · tracking dentro da janela conta como fresco (limite inclusive) · tracking orfao de meses e recusado · um minuto alem da janela recusa … |
| `supabase/functions/_shared/messaging/inbound-event.test.ts` | 10 | M4: responder 1 e coleta confirmada · M4: responder 2 e problema · M2: responder 1 e confirmacao de que esta a caminho · M10: 1 e transito, 2 e problema no veiculo … |
| `supabase/functions/_shared/messaging/registry.test.ts` | 10 | etapa 88: tabela ausente devolve o catalogo do codigo · etapa 88: tabela vazia tambem cai no catalogo do codigo · etapa 88: rota do banco e lida e canal desconhecido e descartado · etapa 145: rota desligada continua vindo do banco com is_enabled falso … |
| `supabase/functions/lalamove-token-refresh/integration-watchdog.test.ts` | 10 | webhook silencioso ha mais de 6 h · webhook recente nao alarma · nunca recebeu webhook conta como silencioso · data invalida nao vira silencio falso-negativo … |
| `supabase/functions/lalamove-uapi/import-status.test.ts` | 10 | [bulk-import] pedido novo (sem status) aceita o status mapeado da UAPI · [bulk-import] PICKED_UP não regride para ON_GOING vindo da UAPI · [bulk-import] DELIVERING não regride para ASSIGNING_DRIVER · [bulk-import] COMPLETED é terminal: não é sobrescrito … |
| `supabase/functions/lalamove-webhook/editSummary.test.ts` | 10 | etapa 107: endereco alterado aparece no resumo e vira patch · etapa 107: contato alterado (nome e telefone) vira um item so · etapa 107: sem mudanca real nao gera resumo nem patch · etapa 107: parada nova e parada removida aparecem no resumo … |
| `scripts/db-audit/check-screen-permission-db-guards.test.mjs` | 9 | cruza permissao e papel da tela com a trava no banco e marca TRAVADA / SEM TRAVA · ignora papel ARIA, papel de mensagem e permissao que so aparece em teste da tela · declara o vocabulario de papeis lido do enum app_role · resume a contagem e lista a trava do banco que a tela ainda nao usa … |
| `src/components/dashboard/__tests__/BatchActionsToolbar.resumo.test.tsx` | 9 | UX-139 — resumo do lote antes de abrir as conversas · mostra quantos abrem e quantos ficam sem contato, e nada abre antes de confirmar · so abre as conversas depois de confirmar · cancelar nao abre nenhuma conversa … |
| `src/components/map/__tests__/GeoHeatmap.test.tsx` | 9 | GeoHeatmap — componente único do item 597 · desenha as camadas de calor de entregas e coletas quando as duas séries estão ligadas · liga só a camada de coletas quando a página escolhe  · mostra o estado vazio de coleta quando a série é só de coletas e não há ponto … |
| `src/components/map/__tests__/MapSettingsPanel.test.tsx` | 9 | MapSettingsPanel Integration · renders correctly when shown · updates sliders correctly · handles save action with loading state … |
| `src/components/map/liveMap/__tests__/liveMapPieces.test.tsx` | 9 | componentes e hooks da etapa 168 (LiveMap) · LiveMapMetricsHud mostra ativos, alertas, media e parados · LiveMapMetricsHud usa travessao quando nao ha veiculo em movimento · LiveMapControlBar dispara cada alternancia … |
| `src/components/orders/newOrder/__tests__/ConfirmacaoNoMapa.test.tsx` | 9 | ConfirmacaoNoMapa · nao renderiza nada sem endereco resolvido · nao renderiza quando o provedor nao devolveu coordenada · pede a imagem estatica centrada no ponto, com marcador … |
| `src/components/orders/newOrder/__tests__/newOrderWizard.test.tsx` | 9 | newOrder/passos (UX-117) · divide o pedido em 4 etapas com id estavel · etapa de remetente explica cada campo que falta · etapa de rota exige praca e veiculo disponivel nela … |
| `src/components/ui/__tests__/form-field.test.tsx` | 9 | FormField (etapa 115) · associa o rotulo ao controle pelo id gerado · liga a mensagem de erro ao campo e marca aria-invalid · hint e erro convivem no aria-describedby, na ordem hint -> erro … |
| `src/hooks/useLalamoveUapi.test.ts` | 9 | extractOrderPage · lê data.order_base_info com valor, data e endereços reais · usa order_datetime_hts quando falta order_time e ignora item sem uuid · devolve o cursor opaco last_id, não o uuid do último item … |
| `src/hooks/__tests__/healthChecks.probesCache.test.ts` | 9 | FE-093 - sonda de API externa com memoria · duas rodadas dentro de 5 min gastam uma unica chamada · passados 5 min a sonda e refeita · resultado ruim vale so 1 min, para a recuperacao aparecer no ciclo seguinte … |
| `src/hooks/__tests__/useActiveAlerts.test.ts` | 9 | useActiveAlerts · deve buscar alertas ativos corretamente · deve mapear null order_id/driver_id para undefined · deve lidar com is_read null defaulting para false … |
| `src/hooks/__tests__/useErrorLogs.test.ts` | 9 | etapa 250 — saneamento do termo de busca · virgula nao cria uma condicao extra · parenteses de mensagem de erro nao fecham o grupo · mantem termo comum intacto … |
| `src/hooks/__tests__/useGeo.contract.test.ts` | 9 | etapa 33 — hooks do contrato do geo-gateway · useGeocode devolve GeoAddress[] cru com o lugar tipado · useGeocode 404 vira lista vazia e não dispara abaixo de 3 caracteres · useRoute envia origin/destination/waypoints como objetos … |
| `src/hooks/__tests__/useGeo.test.ts` | 9 | useGeo · geocode converte GeoAddress[] em features no formato v5 (picker e autocomplete) · geocode 404 vira lista vazia (estado vazio da UI, não erro) · directions monta origin/destination/waypoints e preserva perfil explícito … |
| `src/hooks/__tests__/useTrackingHistory.test.ts` | 9 | useTrackingHistory · deve buscar histórico de tracking · deve lidar com erro graciosamente · deve limpar histórico … |
| `src/hooks/__tests__/useWebhookEvents.test.ts` | 9 | useWebhookEvents · deve buscar eventos sem filtros · deve retornar lista vazia · deve propagar erro … |
| `src/lib/localDay.test.ts` | 9 | localDayKey · agrupa um pedido da noite no dia local, nao no dia UTC · mantem o mesmo dia quando o horario UTC e o de Sao Paulo coincidem · aceita Date e trata o valor como instante real … |
| `src/lib/uapiSnapshot.test.ts` | 9 | describeSnapshotAge · marca leitura direta como ao vivo · mostra a idade da coleta em minutos · usa singular na primeira unidade … |
| `src/lib/__tests__/lalamoveContract.test.ts` | 9 | contrato Lalamove — fixtures reais · parseia a resposta de cotação preservando o TTL de 5 minutos · trata driverId vazio na criação como  · normaliza o status do webhook para o enum canônico … |
| `src/pages/error-state.test.tsx` | 9 | estado de erro em paginas de dados (item 421) · SystemHealthPage: falha mostra aviso e botao de tentar novamente em vez de tela vazia · SystemHealthPage: enquanto carrega mostra o indicador de carregamento · ContactsPage: falha na listagem mostra aviso e botao de tentar novamente … |
| `src/pages/__tests__/AlertConfigurationsPage.banner.test.tsx` | 9 | AlertConfigurationsPage — aviso de canal sem destino (QA-155) · o botao Configurar aponta para o cartao do alerta pendente · o cartao pendente abre direto no formulario do canal que falta · nao mostra o aviso quando todos os canais ligados tem destino … |
| `supabase/functions/_shared/corridaEventos.test.ts` | 9 | sem destino ativo nao chama eventos_publicar (nao polui a fila de falha) · com destino, publica corrida.status@1 com ids e chave de negocio por estado · E284: corrida pedida pelo Loggi leva o loggi_corrida_id nos ids e o motorista so quando ha · E284: corrida nascida na tela nao leva dado de motorista no barramento … |
| `supabase/functions/_shared/describe.test.ts` | 9 | todos os contratos registrados sao descritiveis · contrato desconhecido devolve null · a versao descontinuada aparece sinalizada com sunset · o JSON Schema do contrato traz os campos obrigatorios do schema real … |
| `supabase/functions/escalate-alerts/mensagem.test.ts` | 9 | tituloEscalonado: marca o alerta como escalonado · tituloEscalonado: reentrega nao empilha prefixo · tituloEscalonado: titulo vazio nao gera prefixo solto com sobra · corpoEscalonado: prazo em minutos quando arredonda … |
| `supabase/functions/job-worker/geo-backfill-orders.test.ts` | 9 | grava coordenada de coleta e entrega e marca provedor/precisão · endereço sem número liga requires_address_review · precisão low liga requires_address_review · lado que já tem coordenada não é recotado nem sobrescrito … |
| `supabase/functions/new-device-alert/client-ip.test.ts` | 9 | x-forwarded-for com um salto devolve o proprio IP · x-forwarded-for com varios saltos devolve o cliente, nao o proxy · espacos em volta do valor sao removidos · cf-connecting-ip e usado quando nao ha x-forwarded-for … |
| `supabase/functions/route-analyzer/gate.test.ts` | 9 | getCaller reconhece service_role e o sub do usuario · service_role passa sem consultar user_roles · sem JWT e 401 · viewer recebe 403 (nao gasta IA) … |
| `supabase/functions/send-notification/escalation.test.ts` | 9 | isServiceRoleCaller: token de service_role entra · isServiceRoleCaller: usuario comum autenticado nao entra · isServiceRoleCaller: token ilegivel e header ausente devolvem false · escalacaoAutorizada: service_role pedindo escalacao passa … |
| `supabase/functions/send-notification/fallback.test.ts` | 9 | bitrix24 nao e aceito como canal de fallback · canais que o dispatch conhece continuam aceitos · a lista cobre exatamente os cases do switch de dispatch · o laco de fallback recusa antes de chamar dispatch e registra o motivo … |
| `supabase/functions/send-notification/quiet-hours-payload.test.ts` | 9 | chamador comum perde recipients do corpo e do metadata · service_role mantem os destinatarios ad-hoc · nao muta os objetos de entrada · metadata ausente nao explode … |
| `supabase/functions/test-notification/resolveDestino.test.ts` | 9 | whatsapp dentro da configuracao e aceito · whatsapp fora da configuracao e recusado · um destinatario fora ja recusa o lote inteiro · e-mail compara sem diferenciar maiusculas … |
| `src/__tests__/a11y-estatica.test.ts` | 8 | etapas 129/130/131 - guardas de acessibilidade estatica · nenhum tabIndex positivo em src · nenhum autoFocus em src (etapa 116: foco programatico via useFocusOnMount) · toda <img> tem alt, inclusive multilinha … |
| `src/components/layout/__tests__/saida-protegida.test.tsx` | 8 | SaidaProtegidaProvider (item 278) · sem formulario sujo navega direto, sem perguntar · com formulario sujo pergunta antes de trocar de tela · continuar editando mantem o usuario na tela e preserva o dado … |
| `src/components/map/__tests__/OrderTrackingMap.test.tsx` | 8 | OrderTrackingMap (etapa 58) · mostra aviso quando o token do Mapbox não está disponível · expõe a região com rótulo acessível quando há token · não quebra sem coordenadas nem rota … |
| `src/components/map/__tests__/mapA11yNames.test.tsx` | 8 | etapa 82 — aria-label dos controles de mapa vem do i18n · MapHistoryPanel: botão fechar usa map.actions.closeHistory · MapHistoryPanel: em inglês o aria-label muda de idioma · MapHUD: as três ações expõem nome acessível traduzido … |
| `src/components/map/hooks/__tests__/useGoogleMapsLoader.test.ts` | 8 | useGoogleMapsLoader · reporta não configurado quando falta a chave do conector · respeita a chave injetada via env do conector · resolve imediatamente quando window.google já existe … |
| `src/components/map/hooks/__tests__/useMapboxToken.test.ts` | 8 | useMapboxToken · retorna o token quando a edge function responde com sucesso · expõe mensagem de sessão expirada quando a edge recusa com 401 · tenta de novo (no máximo 2 vezes) quando o servidor falha com 5xx … |
| `src/components/ui/__tests__/back-button.overlay.test.tsx` | 8 | BackButton + overlay (UX-028) · com overlay aberto fecha o overlay e nao navega · sem overlay navega para o pai declarado no route-config · UX-023: tela raiz sem anterior nao mostra Voltar … |
| `src/components/ui/__tests__/confirmar-descarte.test.tsx` | 8 | ConfirmarDescarte (UX-127) · mostra titulo, descricao e as duas saidas · descartar chama onDescartar uma vez · continuar editando pede para fechar o alerta sem descartar … |
| `src/components/ui/__tests__/floating-action-button.a11y.test.tsx` | 8 | FloatingActionButton - semantica de menu (etapa 122) · o gatilho anuncia a acao correta e o estado do menu · as acoes ficam dentro de um menu com itens nomeados · Esc fecha o menu … |
| `src/hooks/systemHealth.test.ts` | 8 | painel de saude nao mostra numero inventado (M-067) · uptime e conexoes fixas nao existem mais · a disponibilidade exibida vem da metrica real · latencia da funcao continua sendo medicao real … |
| `src/hooks/useEvaluateDriver.test.ts` | 8 | assertEvaluation (A-032) · aceita o payload plano que a edge devolve · aceita o atalho de blacklist (riskScore 10, autoBlocked true) · recusa o envelope antigo inventado em vez de estourar TypeError … |
| `src/hooks/useLalamoveStatus.test.ts` | 8 | buildLalamoveStatus · marca os dois canais conectados e usa o e-mail como usuário · não inventa usuário quando a UAPI não manda e-mail · canal rejeitado aparece desconectado … |
| `src/hooks/useMetrics.test.ts` | 8 | autoApprovalRate (M-099) · nao fica negativa quando a fila tem mais linhas que motoristas · conta motorista distinto, nao linha da fila · fila vazia = 100% de auto-aprovacao … |
| `src/hooks/__tests__/healthChecks.ociosidade.test.ts` | 8 | checkRealtime · canal aberto mas caído não conta como saudável · nenhum canal inscrito fica degradado · checkCache … |
| `src/hooks/__tests__/useDashboardStats.test.ts` | 8 | useDashboardStats · deve retornar stats padrão quando supabase retorna zeros · entregas ativas contam todo pedido com motorista · deve calcular onTimeRate corretamente com dados de entrega … |
| `src/hooks/__tests__/usePredictiveAnalysis.test.ts` | 8 | fetchAnalysisData - motorista parado e desvio (etapa 125) · tolerancia alta no pedido nao marca motorista como parado · delay alto com tolerancia folgada tambem nao marca parado · alerta DRIVER_STOPPED aberto vira motorista parado, com os minutos do alerta … |
| `src/hooks/__tests__/useSLAMetrics.test.ts` | 8 | useSLAMetrics · etapa 248: conta motoristas distintos, nao linhas de rastreamento · consome a agregacao do banco em vez de baixar as linhas · devolve onTimeRate null quando nenhuma entrega e mensuravel … |
| `src/lib/deliveryDuration.test.ts` | 8 | deliveryDurationMinutes · mede do horario agendado ate a entrega · devolve null quando falta um dos horarios · descarta horario invertido em vez de transformar em atraso (Math.abs) … |
| `src/lib/indicadorDeRisco.test.ts` | 8 | A-FE-10: nivel de risco qualitativo · marca BAIXO antes do limiar medio · sobe para ALTO quando passa do limiar alto · limiar medio e inclusivo … |
| `src/lib/onTimeRate.test.ts` | 8 | computeOnTimeRate · devolve null sem entrega concluida ou sem hora real · calcula sobre as entregas mensuraveis · onTimeRate … |
| `src/lib/__tests__/authRedirect.test.ts` | 8 | authRedirect - volta para a tela pedida depois do login (etapa 286) · devolve o pathname guardado pelo AppLayout · sem estado nenhum, cai no painel · pathname vazio ou que nao comeca com barra nao vira destino … |
| `src/lib/__tests__/previaSoLeitura.test.ts` | 8 | trava da previa (E212) · previa + banco de producao = somente leitura · producao (dominio sem hash) grava normalmente · host de previa com hash e de escopo (maiusculo tambem) trava … |
| `src/lib/__tests__/rascunhoPedido.test.ts` | 8 | rascunho do novo pedido · grava e devolve o mesmo formulario e as coordenadas · descarta rascunho mais velho que o TTL · descarta rascunho de versao anterior do shape … |
| `src/pages/__tests__/OrdersPage.estados.test.tsx` | 8 | OrdersPage — estados de carga (etapa 184) · mostra o esqueleto enquanto carrega · mostra  · mostra o estado vazio quando nao ha pedido … |
| `supabase/functions/_shared/contract.integration.test.ts` | 8 | [I/O] todo contrato do registro tem caso missing e wrongType validos · [I/O][${c.fn}] campo ausente → 422 formato único · [I/O][${c.fn}] tipo incorreto → 422 no campo ${c.wrongTypeField} · [I/O][${c.fn}] compat: v1 e v2 rejeitam o inválido identicamente … |
| `supabase/functions/_shared/cors.test.ts` | 8 | cors: primeira origem permitida recebe eco · cors: SEGUNDA origem permitida também recebe eco (antes quebrava) · cors: origem desconhecida não recebe header e não cai em * · cors: Vary: Origin entra mesmo quando a origem é recusada … |
| `supabase/functions/_shared/resilienciaIntegracao.test.ts` | 8 | statusDeQueda: 5xx, 429 e rede contam; 4xx de cliente nao · circuito fecha com falhas isoladas e abre apos o limite · circuito aberto bloqueia chamadas ate o cooldown · meia-abertura com sucesso fecha; com falha reabre por outro cooldown … |
| `supabase/functions/_shared/promo-tarefas/contrato.receptor.test.ts` | 8 | lerModoContrato: so aceita avisar e exigir; qualquer outra coisa e off · off: nada muda — corpo fora do contrato ainda entra (como antes da etapa) · avisar: entra, mas o defeito fica no log em vez de sumir · exigir: 422 com o motivo, e a caixa de entrada nao e tocada … |
| `supabase/functions/lalamove-api/telefoneRestrito.test.ts` | 8 | mascara intocada volta a ser o numero guardado; numero digitado fica · sem numero guardado nao manda a mascara a Lalamove · observacao: a mascara volta a ser o numero guardado, com o resto como a pessoa editou · so telefone e mascarado no texto … |
| `supabase/functions/lalamove-webhook/signatureAggregate.test.ts` | 8 | windowStart alinha a janela em multiplos exatos · previousWindowStart devolve a janela anterior · primeira recusa da janela cria a linha com count 1 · recusa seguinte incrementa a contagem da MESMA linha … |
| `supabase/functions/send-notification/quiet-hours.test.ts` | 8 | [quiet-hours] dentro da janela (10:00 UTC = 07:00 local, início inclusive) · [quiet-hours] 1 min antes do início é fora da janela · [quiet-hours] fim é exclusivo (23:00 UTC = 20:00 local) · [quiet-hours] madrugada (01:00 UTC = 22:00 local do dia anterior) é fora da janela … |
| `supabase/functions/web-vitals/payload.test.ts` | 8 | normalizarPagina remove query string e fragmento · normalizarPagina prefixa barra e trata vazio · normalizarPagina limita o tamanho · linhaDaMetrica mapeia campo a campo … |
| `scripts/db-audit/catalog-from-types.test.mjs` | 7 | catalogoDeTypes le tabelas, views, funcoes e enums do schema public · catalogoDeTypes para no export const Constants (nao reabre Enums) · catalogoDeTypes ignora campos internos (Row/Args/Returns) como objetos · catalogoDeTypes devolve a forma esperada pelo supabase-usage-guard … |
| `scripts/db-audit/psql-safe.test.mjs` | 7 | forwards flags/args to psql without the connection string in argv · propagates psql stdin (heredoc), stdout and stderr, and its exit code · propagates a non-zero psql exit code unchanged · derives PGHOST/PGPORT/PGUSER/PGDATABASE/PGPASSFILE from DESTINO_URL and never leaks DESTINO_URL to the child … |
| `src/__tests__/a11y-landmarks.test.ts` | 7 | skip-link e landmarks (etapa 126) · existe skip-link apontando para o conteudo principal · o conteudo principal tem landmark com id alvo do skip-link · UX-102: o teclado tambem pula direto para o menu e para a busca … |
| `src/__tests__/appRoutesSuspense.test.ts` | 7 | App.tsx — toda rota lazy tem Suspense (M-101) · a rota catch-all envolve NotFound no SuspenseWrapper · nenhuma rota do arquivo monta um componente lazy sem SuspenseWrapper · App.tsx — boundary por rota dentro do SuspenseWrapper (etapa 175) … |
| `src/components/dashboard/batchWhatsApp.test.ts` | 7 | A-FE-06: envio em lote do WhatsApp · nunca usa o telefone do cliente no lugar do fornecedor · manda so para quem tem contato de fornecedor · contato em branco conta como ausente … |
| `src/components/layout/__tests__/MobileBottomNav.rbac.test.tsx` | 7 | MobileBottomNav — RBAC (etapa 258) · viewer não vê Aprovações, Pedidos nem atalhos restritos · viewer nao recebe Configuracoes no menu Mais (item 864) · manager vê Aprovações e os itens de gestão … |
| `src/components/layout/__tests__/PageHeader.test.tsx` | 7 | PageHeader · mostra um unico h1 com o titulo e a descricao · o botao de voltar chama quem decide a saida (guarda de dado nao salvo) · sem onVoltar nao inventa botao de voltar … |
| `src/components/layout/__tests__/preferencias-menu.test.ts` | 7 | preferencias-menu (itens 621 e 622) · sem nada gravado, usa o padrao aberto e Principal expandida · guarda e devolve o menu recolhido · preferencia do tablet e tri-estado: sem escolha devolve null (padrao recolhido) … |
| `src/components/orders/orderDetail/__tests__/iconesVeiculo555.test.ts` | 7 | ícones de veículo do detalhe do pedido (item 555) · cobre os 14 serviceTypes do catálogo · mantém os valores legados que o banco grava · cai no carro quando o tipo é desconhecido ou vazio … |
| `src/components/ui/__tests__/smart-breadcrumbs.links.test.tsx` | 7 | acoes rapidas da trilha de navegacao (UX-094) · acao rapida e link com href · tela de metricas tem como atalho a tela irma de mapa · acoes rapidas derivadas das rotas irmas (item 617) … |
| `src/components/webhooks/__tests__/WebhookConfigPanel.test.tsx` | 7 | WebhookConfigPanel (item 697 / AI-5.4) · monta a URL do webhook do ambiente atual · mostra a URL ativa registrada na Lalamove · registra a URL pela acao set-webhook da edge … |
| `src/hooks/useSLOMetrics.test.ts` | 7 | latencyBudgetConsumed · saudavel com p95 abaixo do alvo NAO aparece com 0% livre (era o bug) · saudavel com folga real mostra orcamento livre · situacao saudavel deixa orcamento livre … |
| `src/hooks/__tests__/useAuth.cache.test.tsx` | 7 | useAuth — troca de usuário limpa o cache · SIGNED_OUT limpa o cache mesmo sem clicar em Sair · login de OUTRO usuário não herda o cache do anterior · TOKEN_REFRESHED do mesmo usuário NÃO zera o cache … |
| `src/hooks/__tests__/useContractVersionUsageMonthly.test.ts` | 7 | aggregateMonthly — consolidação da série mensal de versões · retorna vazio para entrada vazia · soma múltiplos contratos por mês e versão · ordena os meses cronologicamente (ascendente) … |
| `src/hooks/__tests__/useDocumentTitle.test.ts` | 7 | ux-067 — titulo da aba por rota · combina o titulo da rota com o nome do produto · sem titulo devolve o titulo base, sem barra solta · UX-056: com secao intercala a area entre a tela e o produto … |
| `src/hooks/__tests__/useMapProviderPolicy.test.ts` | 7 | allowedProvidersFor · libera tudo quando a política é off (fail-open) · restrito a mapbox mantém raster gratuito e tira Google · restrito a google mantém raster gratuito e tira Mapbox … |
| `src/hooks/__tests__/useMessagingMetrics.test.ts` | 7 | calcularMetricas (etapa 140) · sem dados devolve null, nao zero · % entregue ignora fila e bloqueio e conta tempo ate entregar · ignora entrega acima de 72 h na media … |
| `src/hooks/__tests__/useOrderMessages.test.tsx` | 7 | useOrderMessages (etapa 131) · assina notification_messages filtrado pelo pedido · chegada de mensagem invalida a consulta do pedido sem esperar o polling · sem pedido ou desabilitado nao abre canal … |
| `src/hooks/__tests__/useOverlayParam.test.tsx` | 7 | useOverlayParam (UX-149) · le o id da URL · sem o parametro devolve null · abrir define o parametro e preserva os filtros … |
| `src/hooks/__tests__/usePermissions.test.ts` | 7 | usePermissions · deve carregar roles e permissões do usuário · empurra o prazo do papel temporário para a consulta, e não para o JavaScript · deve retornar false para permissões inexistentes … |
| `src/hooks/__tests__/useRiskRules.test.ts` | 7 | useRiskRules · deve buscar e mapear regras de risco · deve retornar lista vazia sem regras · deve propagar erro … |
| `src/hooks/__tests__/useTransicaoDeRota.test.tsx` | 7 | ux-060 — View Transitions na troca de rota · sem suporte no navegador, navega direto e nao marca a rota como animada · com suporte, abre a transicao, marca o html e so libera a foto depois da rota nova pintada · com reduced-motion escolhido em /preferences, nao usa a API e navega direto … |
| `src/lib/permissionKey.test.ts` | 7 | permissionKey / parsePermissionKey (A-041) · ida e volta preserva o UUID inteiro · UUID nao e truncado no primeiro hifen (o bug) · separa papel e permissao corretamente para todos os papeis … |
| `src/lib/__tests__/experiment.test.ts` | 7 | experimentos A/B de navegacao (etapa 178) · hash e o FNV-1a de 32 bits conhecido (espelhado no SQL) · o mesmo usuario cai sempre no mesmo braco · divide ~50/50 entre os dois bracos em 10 mil usuarios … |
| `src/lib/__tests__/filaAprovacoes.test.ts` | 7 | proximoDaFila (UX-132) · decidir o primeiro leva ao segundo · decidir o do meio leva ao que ocupa o lugar dele · decidir o ultimo recua para o anterior … |
| `src/lib/__tests__/html.test.ts` | 7 | escapeHtml · escapa as 5 entidades de HTML · escapa cada símbolo individualmente · não altera strings sem caracteres especiais … |
| `src/lib/__tests__/lalamoveConfig554.test.ts` | 7 | lalamove-config — estado vindo do servidor (item 554) · começa tentando: sem resposta do servidor não esconde telas · não usa mais o localStorage · desliga só quando o servidor diz que falta credencial … |
| `src/lib/__tests__/postgrest.test.ts` | 7 | escapeIlike · entrega o valor entre aspas, unico jeito de a virgula sobreviver · escapa a aspa e a barra invertida, que fecham o valor · nao mutila o termo … |
| `src/pages/__tests__/DriversPage.bulk.test.tsx` | 7 | DriversPage — acao em massa · marcar todos seleciona os dois e mostra a barra de acoes · a barra de acoes nao oferece exportar motoristas (E167) · aprovar em massa chama a mutation uma vez por motorista … |
| `src/pages/__tests__/abaNaUrl.test.ts` | 7 | aba na URL (UX-154) · %s le a aba de ?aba= · %s nao voltou a usar aba fixa · cada pagina declara os valores validos da propria aba … |
| `src/pages/map-tools/__tests__/GeocodingRouteTabs.test.tsx` | 7 | GeocodingTab · mostra a sugestao escolhida com as coordenadas retornadas pelo provedor · lista os resultados da geocodificacao direta ao clicar em Buscar coordenadas · RouteTab … |
| `supabase/functions/_shared/dispatcher.test.ts` | 7 | bearerToken: extrai o token e recusa header sem Bearer · isCronCaller: chave do vault entra sem consultar a Auth API · isCronCaller: apikey sozinho nao autoriza (o cron manda os dois) · isCronCaller: token de anon nega … |
| `supabase/functions/_shared/lalamove-rate-limits.test.ts` | 7 | etapa 205: le o header com sufixo de endpoint (formato real da Lalamove) · etapa 205: uso de 20 de 100 vira 0.94 em fracao (escala do trigger) · etapa 205: reset em milissegundos e aceito · etapa 205: header sem sufixo continua como fallback … |
| `supabase/functions/_shared/messaging/colaboradores-dp.test.ts` | 7 | chaveEmail nao confunde grupo @g.us com e-mail · e-mail do colaborador vira telefone do espelho do DP (celular antes do fixo) · e-mail fora do espelho ou sem telefone vira semDestino · telefone direto e grupo @g.us sao aceitos; repetido e invalido sao tratados … |
| `supabase/functions/evaluate-driver/condicao.test.ts` | 7 | [888] operadores simbolicos e por extenso dao o mesmo veredito · [888] campo ou operador desconhecido nao casa (regra muda nao pune) · [888] campo ausente usa o padrao neutro e nao explodes em motorista novo · [888] incident_count vem do parametro, nao do motorista … |
| `supabase/functions/job-worker/message-fallback.test.ts` | 7 | etapa 90: WhatsApp sem entrega depois do prazo vira SMS e grava a linha filha · etapa 90: se o WhatsApp foi entregue, nao gasta SMS · etapa 90: fallback ja enviado nao repete · etapa 90: antes do prazo configurado nao envia … |
| `supabase/functions/job-worker/route-fixture-replay.test.ts` | 7 | fixture: 40 pontos com sequencia e tempo crescentes · fixture: distancia total declarada bate com a soma dos segmentos · replay: todo ponto do trajeto esta sobre a propria rota (is_on_route=true) · replay: posicao a 600 m do trajeto conta como fora da rota … |
| `supabase/functions/lalamove-api/corpoRequisicao.test.ts` | 7 | 123: cotacao minima leva serviceType, idioma padrao e stops · 123: cotacao com agendamento, rota otimizada, extras e item · 123: sem extra limpo, specialRequests nao vai no corpo (nem como lista vazia) · 123: pedido minimo manda so quotationId, sender e recipients … |
| `supabase/functions/lalamove-api/proofsSync.test.ts` | 7 | podStatusDoSync normaliza status POD da Lalamove v3 · popStatusDoSync normaliza status POP e ignora valor desconhecido · provasDosStops le stops[].POD.status e delivery_code do GET do pedido · persistStopProofs grava status POD e delivery_code no sync sem tocar em imagem … |
| `supabase/functions/lalamove-api/recotacao-antes-do-pedido.test.ts` | 7 | case order relê a cotação e recotiza quando ela passou de 4 minutos · o pedido usa o quotationId recotado, nao o vencido · preço novo vira 409 QUOTATION_PRICE_CHANGED em vez de cobrar sem aviso · sem recotacao possivel responde QUOTATION_EXPIRED sem chamar a Lalamove … |
| `supabase/functions/lalamove-uapi/escritaUapi.test.ts` | 7 | favoritar motorista vira fleet_add_favorite_web · remover favorito vira fleet_del_favorite_web · bloquear e desbloquear motorista · resgatar cupom manda so o codigo … |
| `supabase/functions/lalamove-webhook/fixtures/contract.test.ts` | 7 | fixture ${arquivo}: passa no schema do contrato v1 · fixture ${arquivo}: passa no schema do contrato v2 · driver-assigned: campos que o handler le existem · order-status-changed v3: status em data.order.status e data.status … |
| `supabase/functions/send-notification/phone-normalization.test.ts` | 7 | telefone da configuracao ganha DDI 55 e perde a mascara · telefone que ja vem pontual nao e alterado · numero inutilizavel e rejeitado para cair no log, nao no provedor · zapp: destino de grupo de trabalho não é reduzido a dígitos … |
| `supabase/functions/simulate-driver-movement/replay.test.ts` | 7 | replay: primeiro passo pula o ponto 0 (posicao inicial) e chega ao 1 · replay: e deterministico — mesma entrada, mesma saida · replay: percorre a fixture inteira e para no ultimo ponto · replay: ETA decresce ao longo do trajeto … |
| `supabase/functions/sms-callback/inbound.test.ts` | 7 | resposta de SMS vira inbound com canal sms e provedor do canal · inbound com acento mantem o texto cru: quem normaliza e classifyInbound · opt-out por SMS (SAIR) passa adiante como texto: o efeito e da etapa 114 · payload que nao e resposta e ignorado … |
| `scripts/lib/build-service-worker.test.mjs` | 6 | troca o build id e as listas de hosts · builds diferentes geram sw.js diferentes, senao o navegador nunca atualiza · build id com dois pontos nao quebra o cache name · falha se o sw.js perdeu um placeholder … |
| `src/__tests__/csp-bloqueio.test.ts` | 6 | CSP de bloqueio (etapa 133) · usa o cabecalho de bloqueio, nao o de observacao · mantem o report-uri para acompanhar violacao · trava o que nao tem excecao legitima … |
| `src/__tests__/nav-escala-zoom.test.ts` | 6 | navegacao escala com fonte ampliada (UX-111) · o cabecalho usa min-h em vez de altura fixa · o titulo do cabecalho quebra linha em vez de truncar · a barra inferior usa min-h em vez de altura fixa … |
| `src/components/admin/telemetry/__tests__/NavegacaoTelemetria.test.tsx` | 6 | NavegacaoTelemetria (etapa 174) · chama a RPC da navegacao com a janela de 24 h · soma os totais e mostra a mediana formatada · mostra o vazio quando nao ha evento no periodo … |
| `src/components/admin/telemetry/__tests__/TempoPorTarefa.test.tsx` | 6 | TempoPorTarefa (etapa 170) · consulta a RPC das tarefas com 8 semanas · mostra p50 e p90 em segundos e o total de amostras · cai no rotulo cru quando a tarefa nao esta mapeada … |
| `src/components/auth/ProtectedRoute.mfaDefault.test.tsx` | 6 | etapa 038: ProtectedRoute exige MFA por padrão · rota que nao declara a flag nao abre para quem parou no primeiro fator · quem ainda nao tem fator cai no cadastro, nao na verificacao · etapa 038: App.tsx nao tem rota sem decisao explicita … |
| `src/components/dashboard/__tests__/selecaoPedidos.nome.test.tsx` | 6 | Selecao de pedidos — nome das caixas de selecao · a caixa da linha diz qual pedido seleciona · a caixa do cabecalho diz que seleciona a pagina toda · cai no id da Lalamove quando nao ha id interno … |
| `src/components/lalamove/__tests__/UapiSessionRequired.test.tsx` | 6 | sessão UAPI ausente não vira erro genérico · avisa que falta configuração, com link de configuração e retry · painel do extrato mostra o caminho de configuração em vez do erro cru da edge · painel do extrato mantém o aviso de erro para falhas que não são de sessão … |
| `src/components/lalamove/__tests__/UapiTokenPairForm.test.tsx` | 6 | UapiTokenPairForm (etapa 171) · mantem o envio bloqueado enquanto falta um dos tokens · libera o envio quando os dois tokens estao preenchidos · toggle de visibilidade mostra os dois campos … |
| `src/components/layout/__tests__/MobileBottomNav.ariaCurrent.test.tsx` | 6 | ux-055 - a barra inferior declara aria-current · a rota atual e a unica marcada · abas de navegacao sao links e as acoes do drawer continuam botoes · em outra rota a marca acompanha … |
| `src/components/orders/OrderGeoEvents.test.tsx` | 6 | OrderGeoEvents — etapas 62/63 (painel de eventos + reenvio) · estado vazio explica o que aparece ali em vez de sumir · lista evento com rótulo em PT-BR, distância, ETA e status · status sem destinatário é sinalizado na UI (motivo do reenvio) … |
| `src/components/performance/WebVitalsProducao.test.tsx` | 6 | WebVitalsProducao · mostra p75 e o total de amostras por metrica · classifica p75 acima do limiar bom como  · avisa quando o periodo nao tem nenhuma amostra … |
| `src/contracts/formularios.test.ts` | 6 | payloads do formulario de notificacao (etapa 43) · teste de WhatsApp pelo painel passa no contrato · teste de WhatsApp com tipo de alerta escolhido passa no contrato · todos os canais que o hook de teste usa existem no enum do contrato … |
| `src/hooks/__tests__/overlayStack.test.tsx` | 6 | useOverlayStack (UX-028) · fecha o overlay do topo sem navegar · sem overlay aberto devolve false em vez de navegar para lugar nenhum · useOverlayRegistrado registra so enquanto aberto … |
| `src/hooks/__tests__/rateLimitChart.test.ts` | 6 | etapa 252 — janela real de 24h em buckets horarios · gera 24 buckets, do mais antigo para o mais recente, com hora vazia em zero · soma request_count em vez de contar linhas · descarta linha fora da janela de 24 horas … |
| `src/hooks/__tests__/useAdvancedReports.paginacao.test.ts` | 6 | fetchPeriodRange (etapa 217) · busca os 1500 registros do periodo, nao so a primeira pagina de 1000 · para na primeira pagina quando o periodo cabe nela · ordena por created_at e desempata por id, para a fatia nao mudar entre recargas … |
| `src/hooks/__tests__/useGeoAdmin.latency.test.ts` | 6 | aggregateGeoLatency (etapa 80) · agrupa por provedor e função e calcula p50/p95 · separa provedores e funções diferentes · descarta linhas sem duração e operações que não são do geo-gateway … |
| `src/hooks/__tests__/useListaProgressiva.test.ts` | 6 | useListaProgressiva (etapa 90) · renderiza a primeira leva e informa quantos faltam · cresce de passo em passo ate o total e para · lista menor que o passo aparece inteira e sem botao … |
| `src/hooks/__tests__/useOfflineStorage.test.ts` | 6 | useOfflineStorage · enfileira a decisao e devolve a fila · cacheia a lista para leitura sem sinal · drena a fila quando a sincronizacao aceita a acao … |
| `src/hooks/__tests__/useVoltarComAtalho.test.ts` | 6 | ehAtalhoDeVoltar (item 607 / UX-031) · no Windows/Linux e Alt+Seta esquerda · no macOS e Cmd+Seta esquerda · nao sequestra Ctrl+Seta (troca de area de trabalho) nem outras teclas … |
| `src/i18n/index.test.ts` | 6 | i18n - <html lang> acompanha o idioma (etapa 119) · reflete o idioma ativo no boot · acompanha cada troca de idioma · i18n - idioma sob demanda (etapa 96) … |
| `src/lib/approach.test.ts` | 6 | validateApproachRadius · aceita vazio como padrao do sistema · aceita valor dentro da faixa · recusa negativo, zero, fora da faixa e decimal … |
| `src/lib/external-data-config.test.ts` | 6 | external-data-config · libera o cadastro externo por padrão · respeita o desligamento explícito na chave nova · volta a liberar quando religado … |
| `src/lib/postgrest.test.ts` | 6 | escape de filtro PostgREST (etapa 183 / QA-247) · entrega o valor entre aspas, que e o unico jeito de a virgula sobreviver · escapa a aspa e a barra invertida, que fecham o valor · nao mutila o termo: o valor continua reconhecivel na busca … |
| `src/lib/urgency.test.tsx` | 6 | fila de aprovações — escala de urgência única · $minutos min → nível $nivel · limiares são exatamente 5, 15 e 30 minutos · $minutos min: contador e indicador concordam … |
| `src/lib/userPreferences.test.ts` | 6 | preferencias do usuario no servidor (etapa 154) · descarta modo de tema invalido vindo do banco · mantem idioma suportado e ignora idioma desconhecido · preserva chave desconhecida, para outra tela nao perder o ajuste … |
| `src/lib/__tests__/filterValidSpecialRequests.test.ts` | 6 | filterValidSpecialRequests · remove special request restrito a outra cidade quando o serviço continua válido na nova praça · mantém o special request quando a cidade nova ainda está na lista de restrição · mantém special requests sem restrição de cidade … |
| `src/lib/__tests__/icones-lucide.test.tsx` | 6 | icones do lucide-react - decorativos por padrao (item 218) · icone sem rotulo sai como aria-hidden · icone com aria-label continua exposto ao leitor de tela · icone com role proprio nao e escondido … |
| `src/lib/__tests__/travaPreviaCliente.test.ts` | 6 | cliente Supabase na previa · recusa insert, update, upsert, delete e rpc com PREVIA_SO_LEITURA · deixa a leitura passar · em producao nao existe trava: insert nao e recusado de imediato … |
| `src/pages/geo-ip-aviso.test.ts` | 6 | telas de IP/geobloqueio nao prometem protecao inexistente · GeoBlockingPage diz o alcance real (criar e avaliar entregas) · GeoBlockingPage nao afirma mais que nenhum ponto consulta a lista · GeoBlockingPage nao afirma bloqueio automatico global … |
| `src/pages/__tests__/ApprovalsPage.atalhoFoco.test.tsx` | 6 | ApprovalsPage — atalho destrutivo so com foco na fila (WCAG 2.1.4) · tecla  · tecla  · tecla  … |
| `src/pages/drivers/__tests__/driverStats.test.ts` | 6 | buildDriverStats (item 732) · conta cada status sem somar BLACKLIST em aprovados · conta como recente apenas quem foi cadastrado nos ultimos 30 dias · nao inventa recente quando a data e invalida e lida com lista vazia … |
| `src/routes/__tests__/inventario-rotas.test.ts` | 6 | ux-020 — inventario de rotas x consumidores · o parser encontra as rotas reais (nao pode passar em vazio) · tem linha na config de rotas · tem titulo de cabecalho proprio e breadcrumb que termina nela … |
| `src/routes/__tests__/rotaAtiva.test.ts` | 6 | rotaAtiva — regra unica de item de menu ativo · acende a rota exata e as filhas de URL · a raiz so acende na raiz · nao acende por prefixo de texto (o bug do startsWith) … |
| `src/routes/__tests__/tituloDaPagina.test.ts` | 6 | tituloDaPagina — fonte unica em route-config (item 604) · nenhuma rota cai no titulo padrao Dashboard · alias /dashboard devolve o mesmo titulo e subtitulo da raiz · preserva os titulos proprios que o menu abrevia … |
| `src/services/__tests__/orders.telefone.test.ts` | 6 | telefone dos pedidos · nao pede telefone nem  · mostra o telefone como a visao devolve e mantem comprovante e fornecedor · falha ao ler telefone nao derruba a lista e fica visivel … |
| `supabase/functions/_shared/lalamove/signature.test.ts` | 6 | [HMAC API] string canônica tem os 4 campos e o \\r\\n\\r\\n literal · [HMAC API] GET/DELETE vão com corpo vazio, mas o \\r\\n\\r\\n permanece · [HMAC API] corpo é serializado igual ao que vai no fio (sem espaço) · [HMAC API] assinatura bate com implementação de referência … |
| `supabase/functions/evaluate-driver/fila.test.ts` | 6 | [F-9] revisao sem pedido vai para a fila (incidente nao se perde) · [F-9] bloqueio automatico tem precedencia sobre a fila manual · [F-9] aprovado sem pendencia nao cria nada · [F-9] prioridade: CRITICAL sobe para CRITICAL … |
| `supabase/functions/evaluate-driver/risk.test.ts` | 6 | [risk 091] motorista limpo tem score zero e LOW · [risk 091] mais fatores de risco nunca baixam o score (divisor constante) · [risk 091] os pesos somam 1 e o score fica em 0-10 · [risk 091] criterio de bloqueio: acumulo de risco vira CRITICAL … |
| `supabase/functions/geo-gateway/failover.test.ts` | 6 | primário OK: nenhum fallback é consultado e o provedor é o primário · primário 5xx → fallback responde em UMA chamada e o header aponta o fallback · primário 5xx sem alternativo usável → erro ORIGINAL sobe · entrada inválida NÃO troca de provedor (a falha se repetiria no outro) … |
| `supabase/functions/geo-gateway/metering.test.ts` | 6 | resolveTtl sem config usa o TTL de codigo · geocode Mapbox temporario nunca cacheia (termos Mapbox) · config.retention reduz o TTL de codigo · config.retention nao aumenta o TTL acima do padrao … |
| `supabase/functions/job-worker/finalizacao.test.ts` | 6 | falha passageira: repete mark_job_completed com o mesmo resultado · banco fora: desiste na terceira sem lancar e sem marcar falha · resultado recusado pelo jsonb: conclui sem ele em vez de reexecutar o job · CAS perdido (false) nao repete e aparece no log de producao … |
| `supabase/functions/lalamove-api/clock-skew-195.test.ts` | 6 | relogio dentro de 30 s nao alerta · exatamente 30 s ainda nao alerta (limite e acima de 30 s) · relogio local adiantado em mais de 30 s alerta · relogio local atrasado em mais de 30 s alerta … |
| `supabase/functions/lalamove-api/cotacao-persistida-557.test.ts` | 6 | 557: cotacao completa vira linha com preco, validade e stops · 557: sem quotationId nao grava linha orfa · 557: expiresAt ausente cai no TTL de 5 min · 557: expiresAt ilegivel nao vira linha sem validade … |
| `supabase/functions/lalamove-api/driverPosition.test.ts` | 6 | grava a posicao do motorista no rastreio do pedido · abre o rastreio quando o pedido ainda nao tem linha em active_tracking · sem coordenada nao escreve nada — nao apaga a ultima posicao boa · rastreio encerrado nao recebe posicao nova … |
| `supabase/functions/lalamove-token-refresh/uapi-direct.test.ts` | 6 | [uapi-direct] URL pede refresh_token com cara de portal · [uapi-direct] corpo leva token e refresh_token em args · [uapi-direct] ret=0 devolve o novo par · [uapi-direct] sem refresh_token novo, mantem o atual … |
| … +300 linhas — lista completa em `context.json` | | |

## L. Eventos de webhook tratados (contratos com sistemas externos)

| Evento | Arquivo |
|---|---|
| `dismiss` | `public/sw.js` |
| `string` | `supabase/functions/_shared/messaging/registry.ts` |
| `string` | `supabase/functions/job-worker/index.ts` |
| `challenge` | `supabase/functions/passkey-login/index.ts` |

## M. Efeitos colaterais (e-mail, SMS, cobrança, fila — não são idempotentes por padrão)

| Chamada | Arquivo |
|---|---|
| `invoke(` | `src/components/dashboard/AIRouteChatbot.tsx` |
| `sendWhatsApp` | `src/components/map/MapHUD.tsx` |
| `.add('deviated-marker'` | `src/components/map/hooks/useMapMarkers.ts` |
| `invoke(` | `src/components/map/hooks/useMapboxToken.ts` |
| `invoke(` | `src/components/orders/FetchOrderDialog.tsx` |
| `invoke(` | `src/components/orders/ImportCSVDialog.tsx` |
| `invoke(` | `src/components/orders/OrderGeoEvents.tsx` |
| `notify` | `src/components/orders/newOrder/GuardianSection.tsx` |
| `notifyDeliveryContact` | `src/components/orders/newOrder/GuardianSection.tsx` |
| `notifyDeliveryContact` | `src/components/orders/newOrder/constantes.ts` |
| `notifyDeliveryContact` | `src/components/orders/newOrder/tipos.ts` |
| `invoke(` | `src/components/orders/newOrder/useOrderSubmission.ts` |
| `notifyDeliveryContact` | `src/components/orders/newOrder/useOrderSubmission.ts` |
| `invoke(` | `src/components/orders/orderDetail/OrderAiAnalysisBox.tsx` |
| `invoke(` | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| `invoke(` | `src/components/webhooks/WebhookConfigPanel.tsx` |
| `notifyDeliveryContact` | `src/contracts/schemas.generated.ts` |
| `sendNotification` | `src/contracts/schemas.generated.ts` |
| `invoke(` | `src/hooks/healthChecks.ts` |
| `.add('keyboard-user'` | `src/hooks/useAccessibility.tsx` |
| `.add('mouse-user'` | `src/hooks/useAccessibility.tsx` |
| `notifying` | `src/hooks/useActiveAlerts.ts` |
| `notify_email` | `src/hooks/useAlertConfigurations.ts` |
| `notify_n8n_webhook` | `src/hooks/useAlertConfigurations.ts` |
| `notify_slack` | `src/hooks/useAlertConfigurations.ts` |
| `notify_sms` | `src/hooks/useAlertConfigurations.ts` |
| `notify_whatsapp` | `src/hooks/useAlertConfigurations.ts` |
| `notify_zapp_group` | `src/hooks/useAlertConfigurations.ts` |
| `notify_zapp_message` | `src/hooks/useAlertConfigurations.ts` |
| `notify_email` | `src/hooks/useAlertSettings.ts` |
| `notify_n8n_webhook` | `src/hooks/useAlertSettings.ts` |
| `notify_slack` | `src/hooks/useAlertSettings.ts` |
| `notify_sms` | `src/hooks/useAlertSettings.ts` |
| `notify_whatsapp` | `src/hooks/useAlertSettings.ts` |
| `invoke(` | `src/hooks/useDeviceDetection.ts` |
| `invoke(` | `src/hooks/useDriverEvaluations.ts` |
| `invoke(` | `src/hooks/useEvaluateDriver.ts` |
| `invoke(` | `src/hooks/useExternalData.ts` |
| `invoke(` | `src/hooks/useGeoAdmin.ts` |
| `notify_delivery_contact` | `src/hooks/useGeoAdmin.ts` |
| `invoke(` | `src/hooks/useGeoSearch.ts` |
| `.add('highlight-target'` | `src/hooks/useHighlightScroll.ts` |
| `invoke(` | `src/hooks/useIncidents.ts` |
| `invoke(` | `src/hooks/useLalamoveConfig.ts` |
| `notify_lalamove_quota_low` | `src/hooks/useLalamoveQuota.ts` |
| `invoke(` | `src/hooks/useLalamoveUapi.ts` |
| `invoke(` | `src/hooks/useLoginLockout.ts` |
| `invoke(` | `src/hooks/useMFA.ts` |
| `invoke(` | `src/hooks/useMessaging.ts` |
| `notify` | `src/hooks/useMessagingOrderVariables.ts` |
| `enqueue(` | `src/hooks/useOfflineStorage.ts` |
| `notify` | `src/hooks/useOfflineStorage.ts` |
| `invoke(` | `src/hooks/useRegionResolver.ts` |
| `invoke(` | `src/hooks/useSendManualMessage.ts` |
| `enqueue(` | `src/hooks/useServiceWorker.ts` |
| `invoke(` | `src/hooks/useSystemHealth.ts` |
| `invoke(` | `src/hooks/useTestNotification.ts` |
| `.add('dark'` | `src/hooks/useTheme.ts` |
| `.add('theme-transition'` | `src/hooks/useTheme.ts` |
| `invoke(` | `src/hooks/useUAPIImport.ts` |
| `invoke(` | `src/hooks/useWebAuthn.ts` |
| `notify_email` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_n8n_webhook` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_slack` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_sms` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_whatsapp` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_zapp_group` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_zapp_message` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_delivery_contact` | `src/integrations/supabase/types/geo.tables.ts` |
| `notify_delivery_contact` | `src/integrations/supabase/types/lalamove_pedido.tables.ts` |
| `notify_email` | `src/integrations/supabase/types/views.tables.ts` |
| `notify_n8n_webhook` | `src/integrations/supabase/types/views.tables.ts` |
| `notify_slack` | `src/integrations/supabase/types/views.tables.ts` |
| `notify_sms` | `src/integrations/supabase/types/views.tables.ts` |
| `notify_whatsapp` | `src/integrations/supabase/types/views.tables.ts` |
| `notify_zapp_group` | `src/integrations/supabase/types/views.tables.ts` |
| `notify_zapp_message` | `src/integrations/supabase/types/views.tables.ts` |
| `invoke(` | `src/lib/geo-gateway.ts` |
| `invoke(` | `src/lib/lalamove-api.ts` |
| `notify_email` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_n8n_webhook` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_slack` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_sms` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_whatsapp` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_zapp_group` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_zapp_message` | `src/pages/AlertConfigurationsPage.tsx` |
| `invoke(` | `src/pages/ForgotPasswordPage.tsx` |
| `invoke(` | `src/pages/LiveMapPage.tsx` |
| `notify` | `src/pages/MapsSettingsPage.tsx` |
| `notify_delivery_contact` | `src/pages/MapsSettingsPage.tsx` |
| `notify_email` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_n8n_webhook` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_slack` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_sms` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_whatsapp` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_zapp_group` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_zapp_message` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_delivery_contact` | `src/pages/mapsSettings/useMapsSettingsController.ts` |
| `invoke(` | `supabase/functions/_shared/despacho-alerta.ts` |
| `notify_email` | `supabase/functions/_shared/despacho-alerta.ts` |
| `notify_n8n_webhook` | `supabase/functions/_shared/despacho-alerta.ts` |
| `notify_slack` | `supabase/functions/_shared/despacho-alerta.ts` |
| `notify_sms` | `supabase/functions/_shared/despacho-alerta.ts` |
| `notify_whatsapp` | `supabase/functions/_shared/despacho-alerta.ts` |
| `notify_zapp_group` | `supabase/functions/_shared/despacho-alerta.ts` |
| `notify_zapp_message` | `supabase/functions/_shared/despacho-alerta.ts` |
| `notifyDeliveryContact` | `supabase/functions/_shared/schemas.ts` |
| `sendNotification` | `supabase/functions/_shared/schemas.ts` |
| `notify_zapp_message` | `supabase/functions/_shared/messaging/colaboradores-dp.ts` |
| `notify` | `supabase/functions/_shared/messaging/dispatch.ts` |
| `notify` | `supabase/functions/_shared/messaging/fallback.ts` |
| `notify` | `supabase/functions/_shared/messaging/manual.ts` |
| `notify` | `supabase/functions/_shared/messaging/notify-driver.ts` |
| `notifyDriver` | `supabase/functions/_shared/messaging/notify-driver.ts` |
| `invoke(` | `supabase/functions/check-driver-alerts/index.ts` |
| `notify` | `supabase/functions/check-driver-alerts/index.ts` |
| `notifyDriver` | `supabase/functions/check-driver-alerts/index.ts` |
| `notifying` | `supabase/functions/check-driver-alerts/index.ts` |
| `invoke(` | `supabase/functions/escalate-alerts/index.ts` |
| `invoke(` | `supabase/functions/job-worker/index.ts` |
| `notify` | `supabase/functions/job-worker/index.ts` |
| `notifyDriver` | `supabase/functions/job-worker/index.ts` |
| `notifyDriverEvent` | `supabase/functions/job-worker/index.ts` |
| `notify` | `supabase/functions/job-worker/message-fallback.ts` |
| `notify` | `supabase/functions/lalamove-api/index.ts` |
| `notifyDeliveryContact` | `supabase/functions/lalamove-api/index.ts` |
| `notifyDriver` | `supabase/functions/lalamove-api/index.ts` |
| `notify_delivery_contact` | `supabase/functions/lalamove-api/index.ts` |
| `notify` | `supabase/functions/lalamove-webhook/index.ts` |
| `notifyDriver` | `supabase/functions/lalamove-webhook/index.ts` |
| `notifyDriverEvent` | `supabase/functions/lalamove-webhook/index.ts` |
| `notifyError` | `supabase/functions/lalamove-webhook/index.ts` |
| `notify_webhook_security_event` | `supabase/functions/lalamove-webhook/index.ts` |
| `sendNotification` | `supabase/functions/lalamove-webhook/index.ts` |
| `notify_webhook_security_event` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `resend.emails.send` | `supabase/functions/new-device-alert/index.ts` |
| `notify_whatsapp` | `supabase/functions/send-notification/fallback-channels.ts` |
| `invoke(` | `supabase/functions/send-notification/index.ts` |
| `notifyFieldByChannel` | `supabase/functions/send-notification/index.ts` |
| `notify_bitrix24_task` | `supabase/functions/send-notification/index.ts` |
| `notify_email` | `supabase/functions/send-notification/index.ts` |
| `notify_n8n_webhook` | `supabase/functions/send-notification/index.ts` |
| `notify_slack` | `supabase/functions/send-notification/index.ts` |
| `notify_sms` | `supabase/functions/send-notification/index.ts` |
| `notify_whatsapp` | `supabase/functions/send-notification/index.ts` |
| `notify_zapp_group` | `supabase/functions/send-notification/index.ts` |
| `notify_zapp_message` | `supabase/functions/send-notification/index.ts` |
| `notifying` | `supabase/functions/send-notification/index.ts` |
| `sendEmail` | `supabase/functions/send-notification/index.ts` |
| `sendSms` | `supabase/functions/send-notification/index.ts` |
| `sendWhatsApp` | `supabase/functions/send-notification/index.ts` |
| `invoke(` | `supabase/functions/send-notification/static-map.ts` |
| `notify_zapp_message` | `supabase/functions/test-notification/index.ts` |
| `notify` | `supabase/functions/zapp-callback/ledger.ts` |
| `notify_bitrix24_task` | `supabase/migrations/20251224181640_86877442-4075-4c58-8fcf-7a698b3af567.sql` |
| `notify_email` | `supabase/migrations/20251224181640_86877442-4075-4c58-8fcf-7a698b3af567.sql` |
| `notify_n8n_webhook` | `supabase/migrations/20251224181640_86877442-4075-4c58-8fcf-7a698b3af567.sql` |
| `notify_slack` | `supabase/migrations/20251224181640_86877442-4075-4c58-8fcf-7a698b3af567.sql` |
| `notify_sms` | `supabase/migrations/20251224181640_86877442-4075-4c58-8fcf-7a698b3af567.sql` |
| `notify_whatsapp` | `supabase/migrations/20251224181640_86877442-4075-4c58-8fcf-7a698b3af567.sql` |
| `notify_lalamove_quota_low` | `supabase/migrations/20260723132258_bb348d49-2f3a-458f-885a-327cabee5179.sql` |
| `notify_lalamove_quota_low` | `supabase/migrations/20260723132318_3ef097ec-4ee1-4dec-b0b1-56d2743719f5.sql` |
| `notify_webhook_security_event` | `supabase/migrations/20260723173506_f797adca-6a56-4477-b962-b1a865de6238.sql` |
| `notify_webhook_security_event` | `supabase/migrations/20260723173528_9eed08aa-a74f-46d2-a75e-c0ec25a4c3d7.sql` |
| `notify_bitrix24_task` | `supabase/migrations/20261121193000_fix_escalation_pipeline.sql` |
| `notify_email` | `supabase/migrations/20261121193000_fix_escalation_pipeline.sql` |
| `notify_n8n_webhook` | `supabase/migrations/20261121193000_fix_escalation_pipeline.sql` |
| `notify_slack` | `supabase/migrations/20261121193000_fix_escalation_pipeline.sql` |
| `notify_whatsapp` | `supabase/migrations/20261121193000_fix_escalation_pipeline.sql` |
| `notify_delivery_contact` | `supabase/migrations/20261122130100_geo_foundation.sql` |
| `notify_whatsapp` | `supabase/migrations/20261122130100_geo_foundation.sql` |
| `notify_delivery_contact` | `supabase/migrations/20261122131000_geo_eta_delay.sql` |
| `notify_whatsapp` | `supabase/migrations/20261122150000_fix_alert_configs_anon_insert.sql` |
| `notify_whatsapp` | `supabase/migrations/20261122160000_fix_supplier_notify_disabled.sql` |
| `notify` | `supabase/migrations/20261123120000_geo_budget_cron.sql` |
| `notify_slack` | `supabase/migrations/20261124120000_internal_alert_channels.sql` |
| `notify_whatsapp` | `supabase/migrations/20261124120000_internal_alert_channels.sql` |
| `notify_` | `supabase/migrations/20261126170000_enable_delivery_alert_notifications.sql` |
| `notify_whatsapp` | `supabase/migrations/20261126170000_enable_delivery_alert_notifications.sql` |
| `notify_delivery_contact` | `supabase/migrations/20261128230000_geo_evaluate_tracking_notify_delivery.sql` |
| `notify_` | `supabase/migrations/20261203230000_alertas_seguranca_enfileiram_entrega.sql` |
| `notify_lalamove_quota_low` | `supabase/migrations/20261203230000_alertas_seguranca_enfileiram_entrega.sql` |
| `notify_webhook_security_event` | `supabase/migrations/20261203230000_alertas_seguranca_enfileiram_entrega.sql` |
| `notify` | `supabase/migrations/20261209211000_message_fallback_job_type.sql` |
| `notify_whatsapp` | `supabase/migrations/20261219121010_navegacao_alerta_regressao.sql` |
| `notify_webhook_security_event` | `supabase/migrations/20261219140000_webhook_status_de_job.sql` |
| `notify_` | `supabase/migrations/20261221090000_escalonamento_janela_24h.sql` |
| `notify_bitrix24_task` | `supabase/migrations/20261221090000_escalonamento_janela_24h.sql` |
| `notify_email` | `supabase/migrations/20261221090000_escalonamento_janela_24h.sql` |
| `notify_n8n_webhook` | `supabase/migrations/20261221090000_escalonamento_janela_24h.sql` |
| `notify_slack` | `supabase/migrations/20261221090000_escalonamento_janela_24h.sql` |
| `notify_whatsapp` | `supabase/migrations/20261221090000_escalonamento_janela_24h.sql` |
| `notify` | `supabase/migrations/20261221104000_trigger_atividade_mensagem.sql` |
| `notify_bitrix24_task` | `supabase/migrations/20261221150000_descomissiona_bitrix24.sql` |
| `notify_zapp_group` | `supabase/migrations/20261221153101_desliga_bitrix24.sql` |
| `notify_zapp_message` | `supabase/migrations/20261221153101_desliga_bitrix24.sql` |
| `notify_whatsapp` | `supabase/migrations/20261224140000_alert_driver_no_confirmation.sql` |
| `notify_whatsapp` | `supabase/migrations/20261226153100_alert_configurations_mensageria_operacional.sql` |
| `notify_` | `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql` |
| `notify_bitrix24_task` | `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql` |
| `notify_email` | `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql` |
| `notify_n8n_webhook` | `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql` |
| `notify_slack` | `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql` |
| `notify_whatsapp` | `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql` |
| `notify_zapp_message` | `supabase/migrations/20261229000000_alerta_canal_zapp_substitui_bitrix.sql` |
| `notify_bitrix24_task` | `supabase/migrations/20261231100000_zapp_grupos_colaboradores.sql` |
| `notify_zapp_group` | `supabase/migrations/20261231100000_zapp_grupos_colaboradores.sql` |
| `notify_delivery_contact` | `supabase/migrations/20261231120000_geo_status_live_vocabulary.sql` |
| `notify_` | `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql` |
| `notify_bitrix24_task` | `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql` |
| `notify_email` | `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql` |
| `notify_n8n_webhook` | `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql` |
| `notify_slack` | `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql` |
| `notify_whatsapp` | `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql` |
| `notify_zapp_group` | `supabase/migrations/20261231200000_escalonamento_inclui_canal_zapp.sql` |
| `notify_` | `supabase/migrations/20270105090000_escalonamento_zapp_canais_unificados.sql` |
| `notify_email` | `supabase/migrations/20270105090000_escalonamento_zapp_canais_unificados.sql` |
| `notify_n8n_webhook` | `supabase/migrations/20270105090000_escalonamento_zapp_canais_unificados.sql` |
| `notify_slack` | `supabase/migrations/20270105090000_escalonamento_zapp_canais_unificados.sql` |
| `notify_whatsapp` | `supabase/migrations/20270105090000_escalonamento_zapp_canais_unificados.sql` |
| `notify_zapp_group` | `supabase/migrations/20270105090000_escalonamento_zapp_canais_unificados.sql` |
| `notify_zapp_message` | `supabase/migrations/20270105090000_escalonamento_zapp_canais_unificados.sql` |
| `notify_zapp_group` | `supabase/migrations/20270106090000_liga_escalonamento_das_configuracoes.sql` |
| `notify_zapp_message` | `supabase/migrations/20270106090000_liga_escalonamento_das_configuracoes.sql` |

## N. Regras citadas em comentários do código

| Comentário | Arquivo |
|---|---|
| failures that must never break the UI flow. | `eslint.config.js` |
| silencia em producao e manda o erro para `errorMonitoring`. Em `warn` a regra | `eslint.config.js` |
| Etapa 164: a regra de `any` vale para o codigo do app (`src`, `e2e`), nao | `eslint.config.js` |
| banco. Com a regra ligada aqui, o job do CI quebrava em 27 linhas. | `eslint.config.js` |
| Specs em quarentena (com prazo e issue) não rodam; ver e2e/quarantine.js. | `playwright.config.ts` |
| quebra com "supabaseUrl is required" e o teste acusa falha falsa. O CI | `playwright.config.ts` |
| sobe. Os valores antigos (51 / 40 / 43 / 49) foram medidos apenas sobre | `vitest.config.ts` |
| Item 483: o carregamento tem limite de 10 s e oferece Tentar de novo/Voltar. | `src/App.tsx` |
| validação vira uma violação de CSP. `jitless` desliga o gerador de código e | `src/main.tsx` |
| mantém a validação pelo interpretador — nada muda para quem usa os schemas. | `src/main.tsx` |
| * Gráfico de tendência de longo prazo (série mensal agregada) da proporção de | `src/components/admin/telemetry/ContractVersionMonthlyTrend.tsx` |
| Tendência de longo prazo (série mensal consolidada) */} | `src/components/admin/telemetry/ContractVersionUsagePanel.tsx` |
| "usuarios" de cada variante deve ficar proxima da metade do total. As | `src/components/admin/telemetry/ExperimentosDeNavegacao.tsx` |
| "urgente" no indicador, ela não pode continuar parecendo "atenção" aqui. | `src/components/approvals/WaitingTimeCounter.tsx` |
| Check permission | `src/components/auth/PermissionGate.tsx` |
| normalmente; so 18 das 49 rotas tinham a flag. Quem deve ficar sem declara | `src/components/auth/ProtectedRoute.tsx` |
| Permission check | `src/components/auth/ProtectedRoute.tsx` |
| MFA required but no verified factor -> must enroll first | `src/components/auth/ProtectedRoute.tsx` |
| MFA required but not verified | `src/components/auth/ProtectedRoute.tsx` |
| antes, com quantos abrem, quantos ficam sem contato e o limite do navegador. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| cabecalho e a trilha de passos (Stepper, UX-118); cada tela traz apenas o | `src/components/import/ImportWizard.tsx` |
| * Erro de validacao do access token, ligado ao campo (etapa 132). */ | `src/components/lalamove/UapiTokenPairForm.tsx` |
| * Erro de validacao do refresh token, ligado ao campo (etapa 132). */ | `src/components/lalamove/UapiTokenPairForm.tsx` |
| Enable audio on first user interaction (required by browsers) | `src/components/layout/AppLayout.tsx` |
| Item 619/620: mesma regra dos menus laterais. `startsWith` acendia a aba | `src/components/layout/MobileBottomNav.tsx` |
| Item 620: a mesma regra do menu lateral e da barra inferior. | `src/components/layout/MobileSidebar.tsx` |
| de outros controles e nao violar a regra jsx-a11y de elemento interativo. | `src/components/layout/MobileSidebar.tsx` |
| Item 481 + regra axe `scrollable-region-focusable`: o esqueleto fica em um | `src/components/layout/RouteSkeleton.tsx` |
| Item 620: a mesma regra do menu mobile e da barra inferior. | `src/components/layout/Sidebar.tsx` |
| testada importando o app. Antes so um teste que copiava a regra para dentro | `src/components/layout/Sidebar.tsx` |
| dele (src/__tests__/improvements-validation.test.tsx) dizia cobrir isso. | `src/components/layout/Sidebar.tsx` |
| apenas a categoria Principal expandida. | `src/components/layout/preferencias-menu.ts` |
| Preferencia local opcional: modo privado/cota cheia nao pode quebrar o menu. | `src/components/layout/preferencias-menu.ts` |
| Preferencia local opcional: modo privado/cota cheia nao pode quebrar o menu. | `src/components/layout/preferencias-menu.ts` |
| Preferencia local opcional: modo privado/cota cheia nao pode quebrar o menu. | `src/components/layout/preferencias-menu.ts` |
| nivel e categoria vazia depois do filtro saem da lista. Mesma regra que o Sidebar | `src/components/layout/sidebar-config.ts` |
| 22c55e">No prazo</span>'; | `src/components/map/GeoHeatmap.tsx` |
| Etapa 188: quem decide o provedor é a mesma regra das outras telas | `src/components/map/OrderTrackingMap.tsx` |
| * Maximo de pontos de trilha por pedido: `tracking_events` cresce sem limite. */ | `src/components/map/googleLayers.ts` |
| * `expected_route` chega como `jsonb` do banco. Delega a validacao para | `src/components/map/googleLayers.ts` |
| * Deve ser chamada dentro do handler `style.load` do Mapbox, pois camadas só | `src/components/map/mapLayers.ts` |
| Lista completa de veículos no tooltip (sem limite de 3). | `src/components/map/markerFactories.ts` |
| marcador se chamava apenas "Operacional" e não dava para saber qual entrega era. | `src/components/map/markerFactories.ts` |
| * Subconjunto mínimo de `Map` usado na limpeza de camadas de rota. */ | `src/components/map/hooks/mapLayerHelpers.ts` |
| * Destroi todos os markers e limpa refs internas. Deve ser invocada no | `src/components/map/hooks/useMapMarkers.ts` |
| Pedido que deixou de ter coleta/entrega no snapshot nao pode deixar pino orfao. | `src/components/map/hooks/useMapMarkers.ts` |
| Auto-fit apenas quando não há seleção ativa. | `src/components/map/hooks/useMapMarkers.ts` |
| tipo, tempo parado, veiculo selecionado). O componente apenas compõe a tela. | `src/components/map/liveMap/useLiveMapView.ts` |
| alteracao de comportamento para o LiveMap apenas compor. | `src/components/map/liveMap/useMapLayers.ts` |
| Densidade adaptativa: atualiza a banda de zoom apenas quando cruza o limiar, | `src/components/map/liveMap/useMapLayers.ts` |
| `useRealtimeSubscriptions`), que nao pode arrastar o componente inteiro. | `src/components/notifications/notificationTypes.ts` |
| * Etapa 40: separa "acabou o orçamento / limite do provedor" (429) de "caiu a rede" | `src/components/orders/AddressAutocomplete.tsx` |
| não pode descobrir na cotação que ficou sem busca de endereço. | `src/components/orders/AddressAutocomplete.tsx` |
| * Campo de CEP com máscara, validação e busca ViaCEP. Após localizar | `src/components/orders/CepQuickFill.tsx` |
| * Teto por importacao — acima disso o arquivo deve ser dividido. */ | `src/components/orders/csvImport.ts` |
| * Teto de tamanho do arquivo: 5 MB cobre com folga o limite de 500 IDs. */ | `src/components/orders/csvImport.ts` |
| * Item Information (Lalamove v3) — apenas serviços que aceitam `item`. */ | `src/components/orders/newOrder/CargoSection.tsx` |
| pedido. As seções de UI recebem apenas as fatias de que precisam. | `src/components/orders/newOrder/useNewOrderController.ts` |
| Pedido criado ou descartado: o rascunho nao pode sobreviver a isso. | `src/components/orders/newOrder/useNewOrderForm.ts` |
| fonte única já testada, em vez de reimplementar a regra na tela. | `src/components/orders/newOrder/useNewOrderForm.ts` |
| Validação E.164 dos telefones (Lalamove v3 exige celular BR válido). | `src/components/orders/newOrder/useNewOrderForm.ts` |
| geocodificacao no formulario, enviamos apenas o endereco — a API | `src/components/orders/newOrder/useOrderSubmission.ts` |
| apenas "Edge Function returned a non-2xx status code". | `src/components/orders/newOrder/useOrderSubmission.ts` |
| operador NAO pode ver "sucesso" — o pedido existe, foi cobrado e nao esta | `src/components/orders/newOrder/useOrderSubmission.ts` |
| silencioso: não deve bloquear o fluxo do pedido */}); | `src/components/orders/newOrder/useOrderSubmission.ts` |
| A visao entrega a mascara no lugar do numero para quem nao pode ver contato: | `src/components/orders/orderDetail/DriverSection.tsx` |
| A visao entrega a mascara no lugar do numero para quem nao pode ver contato. | `src/components/orders/orderDetail/OrderSummarySection.tsx` |
| * A view (`OrderActions`) so compoe; toda a regra de negocio — invalidacao das | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| parentesco de negocio em `PAIS_DOS_ATALHOS`. | `src/components/ui/breadcrumb-config.ts` |
| * Visible label used for aria-label and tooltip. Required for accessibility. */ | `src/components/ui/icon-button.tsx` |
| * Accessible icon-only button with required label for aria-label and tooltip. | `src/components/ui/icon-button.tsx` |
| Item 475: atalho de recente/favorito não pode levar a rota que o papel não abre. | `src/components/ui/smart-breadcrumbs.tsx` |
| Item 614: a trilha mobile repete a regra do desktop (sem tela-pai, sem trilha). | `src/components/ui/smart-breadcrumbs.tsx` |
| 1) o servidor emite o challenge (o cliente anonimo nao pode gravar em | `src/contracts/schemas.generated.ts` |
| validação (ou derrubava a função em 500, quando `req.json()` falhava). O | `src/contracts/schemas.generated.ts` |
| index.ts:104 usa Number(src.limit): string numérica é aceita e o clamp | `src/contracts/schemas.generated.ts` |
| lido aqui. A validação roda sobre o texto já lido, sem reconsumir o stream. | `src/contracts/schemas.generated.ts` |
| e deixa o job em loop PROCESSING→PENDING→PROCESSING para sempre. Toda regra de negócio | `src/contracts/schemas.generated.ts` |
| index.ts:682-684 delega a validação à Lalamove (422 com o campo exato). | `src/contracts/schemas.generated.ts` |
| O handler DEVE remover `action`/`orderId` antes de repassar (passo 5 das notas). | `src/contracts/schemas.generated.ts` |
| mensagem a um numero avulso. Limite de 1000 caracteres porque acima disso a | `src/contracts/schemas.generated.ts` |
| rate limit do provedor. O painel de saude refaz a rodada a cada minuto; sem | `src/hooks/healthChecks.ts` |
| limite de chamadas). Resultado bom vale 5 min; resultado ruim vale 1 min para | `src/hooks/healthChecks.ts` |
| security_invoker: sem permissão em cache_refresh_log o join vem nulo e | `src/hooks/healthChecks.ts` |
| Le a largura ja na primeira renderizacao: o tablet nao pode piscar o menu | `src/hooks/use-mobile.tsx` |
| `fontSize` e recalculado abaixo; `largerText` e legado e nao pode sobreviver | `src/hooks/useAccessibilitySettings.ts` |
| Falha na janela anterior nao deve quebrar o relatorio principal. | `src/hooks/useAdvancedReports.ts` |
| outra aba salvou primeiro e este update nao pode sobrescrever. */ | `src/hooks/useAlertConfigurations.ts` |
| O liga/desliga e os minutos vivem na linha do canal da regra | `src/hooks/useAlertSettings.ts` |
| Falha de leitura nao pode virar INSERT as cegas: com a chave unica | `src/hooks/useAlertSettings.ts` |
| retorno de coluna liberada; o erro nao pode passar em silencio. | `src/hooks/useAlertSettings.ts` |
| que expira, é revogada ou é encerrada em outra aba não passa pelo botão | `src/hooks/useAuth.tsx` |
| dispara de hora em hora com o mesmo id e não pode zerar o cache. | `src/hooks/useAuth.tsx` |
| security_invoker + RLS admin em cache_refresh_log: sem permissão o join | `src/hooks/useCacheViews.ts` |
| sem argumento refresca as 3 views; com argumento, apenas a informada. | `src/hooks/useCacheViews.ts` |
| @param limit - Quantidade de drivers (padrão: 10) | `src/hooks/useCachedStats.ts` |
| `.limit(500)` fixo deixava o contato mais antigo — o que mais se reusa num | `src/hooks/useContacts.ts` |
| permissões — evitando orientar o usuário para ações que ele não pode executar. | `src/hooks/useContextualHints.ts` |
| SECURITY DEFINER). Centraliza a regra de negócio no banco e reduz o payload | `src/hooks/useContractV1SunsetReadiness.ts` |
| * `true` quando a proporção de `v1` já está no/abaixo do limite seguro. */ | `src/hooks/useContractV1SunsetReadiness.ts` |
| * Limite (p.p.) usado para decidir a remoção segura. */ | `src/hooks/useContractV1SunsetReadiness.ts` |
| * Tendência de longo prazo do uso de versões de contrato, lida da tabela | `src/hooks/useContractVersionUsageMonthly.ts` |
| * A janela é limitada a 6h porque o pg_net apaga `net._http_response` nesse prazo. | `src/hooks/useCronJobsHealth.ts` |
| Fonte unica: estimated_delivery (ou scheduled_at) e o prazo contratual; | `src/hooks/useDashboardStats.ts` |
| pedido sem prazo registrado fica fora da conta, nao vira "no prazo". | `src/hooks/useDashboardStats.ts` |
| Mesma regra dos outros painies: src/lib/deliveryDuration.ts | `src/hooks/useDeliveryMetrics.ts` |
| `JSON.stringify` basta porque todos os formularios guardam apenas escalares e | `src/hooks/useDirtyTracker.ts` |
| Etapa 250: erro de busca nao pode derrubar a tela inteira como se o | `src/hooks/useErrorLogs.ts` |
| - =term     : Exact match (items must include "term" exactly) | `src/hooks/useFuseSearch.ts` |
| - ^term     : Prefix match (items must start with "term") | `src/hooks/useFuseSearch.ts` |
| - term$     : Suffix match (items must end with "term") | `src/hooks/useFuseSearch.ts` |
| - !term     : Negation (items must NOT include "term") | `src/hooks/useFuseSearch.ts` |
| - 'term     : Include match (items must include "term") | `src/hooks/useFuseSearch.ts` |
| How close the match must be to the location | `src/hooks/useFuseSearch.ts` |
| `place-details` (ou quando o campo é limpo): é a regra de cobrança por sessão do | `src/hooks/useGeo.ts` |
| * Geocoda um endereço fixo no provedor e devolve latência, SKU e rate limit. */ | `src/hooks/useGeoAdmin.ts` |
| retrieve (regra de cobrança por sessão do Search Box, ToS etapa 8). | `src/hooks/useGeoSearch.ts` |
| inflando o sku `searchbox_session`. Renovamos aos 170 s para nunca chegar no limite. | `src/hooks/useGeoSearch.ts` |
| sugestões, então o cache não pode devolver a lista do centro anterior. | `src/hooks/useGeoSearch.ts` |
| Etapa 176: o PostgREST devolve no maximo o numero de linhas configurado no | `src/hooks/useIncidents.ts` |
| acao. Falha aqui nao pode derrubar a mutation do incidente, que ja foi gravada. | `src/hooks/useIncidents.ts` |
| v2: além do lockout por e-mail, considera bloqueio/rate-limit por IP. | `src/hooks/useLoginLockout.ts` |
| v2: rate-limit progressivo + detecção de atividade suspeita por IP. | `src/hooks/useLoginLockout.ts` |
| 42501 toda vez e, se um dia a permissão voltasse, o próprio login | `src/hooks/useLoginLockout.ts` |
| * `void` proposital: falha de auditoria não pode desfazer um MFA já aprovado. | `src/hooks/useMFA.ts` |
| Falhar aqui nao pode abrir tela que exige segundo fator (ver ProtectedRoute) | `src/hooks/useMFA.ts` |
| Etapa 176: o papel tem uma unica definicao (src/lib/roles.ts); aqui apenas reexporta. | `src/hooks/usePermissions.ts` |
| Falhar aqui derruba o acesso; uma oscilacao de rede nao pode expulsar o operador | `src/hooks/usePermissions.ts` |
| Verificar se usuário tem uma permissão específica | `src/hooks/usePermissions.ts` |
| "nao consegui ler os papeis" e diferente de "nao tem permissao": o gate | `src/hooks/usePermissions.ts` |
| 24 * 60 * 60 * 1000).toISOString()).limit(50), | `src/hooks/usePredictiveAnalysis.ts` |
| Get current permission status | `src/hooks/usePushNotifications.ts` |
| Request notification permission | `src/hooks/usePushNotifications.ts` |
| * Rota do app que o clique na notificacao deve abrir. */ | `src/hooks/usePushNotifications.ts` |
| `src/pages` nao pode chamar `supabase.from` (etapa 173). | `src/hooks/useQueryTelemetry.ts` |
| Etapa 177: paginas explicitas. O PostgREST corta no limite do projeto sem | `src/hooks/useRateLimiting.ts` |
| Buscar logs de rate limit | `src/hooks/useRateLimiting.ts` |
| `permanent` (Geocoding v6) — resultado temporário não pode ser retido | `src/hooks/useRegionResolver.ts` |
| * Máximo de coordenadas novas resolvidas por execução (proteção de custo). */ | `src/hooks/useRegionResolver.ts` |
| * Máximo de chaves por consulta ao backend (evita URLs longas no filtro `in`). */ | `src/hooks/useRegionResolver.ts` |
| ignoreDuplicates: gravamos apenas inserts. Regiões são determinísticas | `src/hooks/useRegionResolver.ts` |
| Fetch all required data in parallel | `src/hooks/useSLAMetrics.ts` |
| Falha de consulta nao pode virar "100% no prazo": quem decide o que mostrar | `src/hooks/useSLAMetrics.ts` |
| (Antes era p95/alvo, que marcava 100% consumido quando o p95 apenas | `src/hooks/useSLOMetrics.ts` |
| frontend. Agora ele aparece apenas em `failureSources`. | `src/hooks/useSLOMetrics.ts` |
| Latência (apenas operações com duração medida) | `src/hooks/useSLOMetrics.ts` |
| Request notification permission | `src/hooks/useSecurityPushNotifications.ts` |
| * A edge `send-manual-message` responde 200 quando saiu, 409 quando a regra de | `src/hooks/useSendManualMessage.ts` |
| negocio barrou (opt-out, modo sombra, sem provedor...) e 502 quando o provedor | `src/hooks/useSendManualMessage.ts` |
| Etapa 93: o health check nao pode virar uma chamada de 30 em 30 s a edge | `src/hooks/useSystemHealth.ts` |
| * Tempo maximo de espera pela pintura da rota nova antes de liberar o navegador. */ | `src/hooks/useTransicaoDeRota.ts` |
| janela) e nao pode escrever no localStorage: `local` e lido uma unica | `src/hooks/useUserPreferences.ts` |
| navega para o destino calculado pelo route-config (mesma regra do botao). | `src/hooks/useVoltarComAtalho.ts` |
| `passkey-login`): o navegador anonimo nao tem permissao para gravar em | `src/hooks/useWebAuthn.ts` |
| * Custo mínimo (string vazia = sem filtro). */ | `src/hooks/advancedReports/tipos.ts` |
| * Custo máximo (string vazia = sem filtro). */ | `src/hooks/advancedReports/tipos.ts` |
| * Limite maximo de linhas que o PostgREST devolve quando a consulta nao pede `.range()`. */ | `src/hooks/advancedReports/tipos.ts` |
| pode ter varias linhas. So a linha deste canal guarda a regra (liga/desliga | `src/lib/alertRuleChannel.ts` |
| * Uma linha por alert_type, de forma deterministica: a do canal da regra vence | `src/lib/alertRuleChannel.ts` |
| A regra que barra responde sem erro e com "falso": sem isto a tela diria que arquivou. | `src/lib/arquivar.ts` |
| - Validação de formato (8 dígitos, não sequencial) | `src/lib/cep.ts` |
| * Antes cada tela tinha a sua regra: o Analytics somava apenas pedidos com os | `src/lib/deliveryDuration.ts` |
| apenas pelos pedidos que tem duracao mensuravel. `null` = sem dado, para a | `src/lib/deliveryDuration.ts` |
| Silently fail - métrica de uso não pode travar o mapa | `src/lib/geo-gateway.ts` |
| * Toda chamada ao gateway passa pelo circuit breaker (regra de domínio: | `src/lib/lalamove-api.ts` |
| Erro de negócio devolvido com status 4xx não conta como falha de integração. | `src/lib/lalamove-api.ts` |
| cidade de coleta nao ofereca — ex.: Curitiba aceita apenas CAR, HATCHBACK, | `src/lib/lalamoveCatalog.ts` |
| * `true` somente quando há motorista real atribuído. */ | `src/lib/lalamoveGuards.ts` |
| * Decide se um evento de webhook deve ser aplicado. Webhooks podem chegar | `src/lib/lalamoveGuards.ts` |
| * Regra: os **códigos** vivem em `lalamoveCatalog.ts` / `types/lalamove.ts`. | `src/lib/lalamoveLabels.ts` |
| Este módulo contém apenas apresentação — nunca lógica de negócio. | `src/lib/lalamoveLabels.ts` |
| ação quando ela é legítima — o erro remoto vira apenas rede de segurança. | `src/lib/lalamoveOrderEdit.ts` |
| - `edit`: apenas após atribuição do motorista e antes da coleta. Durante | `src/lib/lalamoveOrderEdit.ts` |
| 24 * 60) return { valid: false, iso: '', error: 'Agendamento máximo: 30 dias' }; | `src/lib/lalamoveValidation.ts` |
| * Em computador compartilhado o proximo login nao pode herdar tema, som, | `src/lib/limpezaDeLogout.ts` |
| Um pedido em USD nao deve rotular um total dominado por BRL. | `src/lib/money.ts` |
| nao batiam; pior, pedido sem prazo registrado entrava como "no prazo". | `src/lib/onTimeRate.ts` |
| - Prazo contratual = `estimated_delivery`; sem ele, `scheduled_at`. | `src/lib/onTimeRate.ts` |
| - Mensuravel = entregue (`actual_delivery`) E com prazo. `delay_minutes` e o | `src/lib/onTimeRate.ts` |
| * Entregues sem prazo registrado: nao entram na conta, mas a tela pode citar. */ | `src/lib/onTimeRate.ts` |
| busca NÃO pode ser local (Fuse) — filtrar só o que já está na página faz o | `src/lib/orderSearch.ts` |
| * Também não pode ser a sintaxe estendida do Fuse (`^x`, `x$`, `=x`, `!x`): | `src/lib/orderSearch.ts` |
| * Regra: o termo vai para o banco como ilike em três colunas, com escape do | `src/lib/orderSearch.ts` |
| * Validação e normalização de telefones no padrão E.164 (Lalamove v3). | `src/lib/phone.ts` |
| - `phone` deve estar em E.164 (`+` seguido de 8–15 dígitos). | `src/lib/phone.ts` |
| Extrai apenas dígitos, preservando o + inicial se existir. | `src/lib/phone.ts` |
| Celular: primeiro dígito do assinante é 9. Fixo: 2 a 5 (regra da Anatel). | `src/lib/phone.ts` |
| Não altera o valor armazenado — apenas o texto visível ao usuário. | `src/lib/phone.ts` |
| * true quando a escrita deve ser recusada. */ | `src/lib/previaSoLeitura.ts` |
| * UX-121: o logout nao pode deixar dado de terceiro para o proximo login. | `src/lib/rascunhoPedido.ts` |
| * Todas as camadas (roteamento, sidebar, gates de permissão) leem daqui para não | `src/lib/roles.ts` |
| * `true` se `role` atende (ou supera) o nível de `required`. */ | `src/lib/roles.ts` |
| * `statusColor()` devolve `hsl(var(--token))`, que apenas o CSS resolve; passar | `src/lib/statusPalette.ts` |
| * Garante que a informação de status NÃO dependa apenas da cor: cada nível | `src/lib/statusPalette.ts` |
| ── Rate limit ─────────────────────────────────────────────────────────── | `src/lib/uapiErrors.ts` |
| * `true` quando o erro é "não existe sessão UAPI" — caso em que a tela deve | `src/lib/uapiErrors.ts` |
| * Item 657: toda mensagem do canal passa por validacao estrita antes de | `src/lib/uiChannel.ts` |
| * A validacao e escrita a mao (sem `zod`) de proposito: `src/lib/uiChannel.ts` | `src/lib/uiChannel.ts` |
| Se houver apenas uma palavra, retorna as 2 primeiras letras. | `src/lib/user-display.ts` |
| As conhecidas que falharam na validacao ficam de fora (nao voltam no laco). | `src/lib/userPreferences.ts` |
| * Regra: toda mutacao que pode ser negada por politica pede `.select('id')` e | `src/lib/writeGuard.ts` |
| policy) — sem esta traducao a tela dizia "sem permissao" e o gestor nao | `src/lib/writeGuard.ts` |
| * O telefone passa pela validação que já existe no projeto | `src/lib/zappWeb.ts` |
| o detalhe por pedido e para conferir custo e prazo, nao para levar pessoas. | `src/pages/AdvancedReportsPage.tsx` |
| digitada viram apenas "havia filtro". | `src/pages/AdvancedReportsPage.tsx` |
| Regra desligada: o modal e estado da UI aberto em reacao a URL (?alerta=), | `src/pages/AlertsPage.tsx` |
| Regra desligada: o modal e estado da UI aberto em reacao a URL (?motorista=), | `src/pages/DriversPage.tsx` |
| * Sem permissao de exclusao (RLS so deixa admin apagar) a prop nao vem e o botao some. */ | `src/pages/ErrorMonitoringPage.tsx` |
| falha de rede caem no desvio; validação e limite continuam sendo erro. | `src/pages/ForgotPasswordPage.tsx` |
| Item 747 (A-FE-24): período sem pontos não pode parecer um mapa vazio sem explicação. | `src/pages/HeatmapPage.tsx` |
| Regra desligada: o dialogo e estado da UI aberto em reacao a URL (?incidente=), | `src/pages/IncidentsPage.tsx` |
| Antes a tela dizia sempre "Erro ao fazer retry": o motivo (sem permissao, | `src/pages/JobQueuePage.tsx` |
| dispara job nenhum: apenas recarrega. | `src/pages/JobQueuePage.tsx` |
| existiam apenas no backend: histórico por cursor, extrato/comprovantes, | `src/pages/LalamoveOperationsPage.tsx` |
| dispara WhatsApp real ao fornecedor). Em producao o botao nao deve existir. | `src/pages/LiveMapPage.tsx` |
| Item 464: cancelar nao pode jogar quem ja esta logado de volta na | `src/pages/MFAVerifyPage.tsx` |
| de correcao abaixo (item 572) nao pode reescrever a URL sem precisar. | `src/pages/OrdersPage.tsx` |
| endereco de cliente e motorista para fora do sistema, o que a regra do dono | `src/pages/OrdersPage.tsx` |
| A-FE-20: falha de rede ou de permissao nao pode aparecer como "zero | `src/pages/ReportsPage.tsx` |
| * Fonte única dos campos de regra. Cada item aqui precisa ter um `case` no | `src/pages/RiskRulesPage.dialogs.tsx` |
| `evaluateCondition` da edge evaluate-driver — campo sem case vira regra | `src/pages/RiskRulesPage.dialogs.tsx` |
| failed/cancelled_deliveries e 0 com external_*. Regra sobre eles fica | `src/pages/RiskRulesPage.dialogs.tsx` |
| Item 278: sair pelo menu com a regra em edicao tambem pede confirmacao. | `src/pages/RiskRulesPage.tsx` |
| Item 848: sinaliza na lista que o campo da regra nao tem historico gravado. | `src/pages/RiskRulesPage.tsx` |
| concedido, inclusive o que um Visualizador não pode fazer. | `src/pages/RolesPage.tsx` |
| Etapa 78: SMS usa a mesma regra de telefone do WhatsApp — numero sem DDI | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| status seria invencao. O rodape de cada card mostra apenas dado calculado. | `src/pages/drivers/DriverStatsCards.tsx` |
| Action Required */} | `src/pages/evaluations/EvaluationDetails.tsx` |
| cidr (opcionais). Cada linha passa pela mesma validacao do formulario manual. | `src/pages/ip-whitelist/ImportIPsDialog.tsx` |
| * Rótulo de negócio para cada função geo (a chave é o CHECK do banco). */ | `src/pages/mapsSettings/constantes.ts` |
| O clique no checkbox ou em "Todos" nao pode abrir/fechar o modulo. | `src/pages/permissions/PermissionModuleList.tsx` |
| O nome da permissao fica num <span> irmao (linha acima), sem | `src/pages/permissions/PermissionModuleList.tsx` |
| "interruptor, ligado". Em RBAC, ligar a permissao errada e | `src/pages/permissions/PermissionModuleList.tsx` |
| regra dos demais paineis (`deliveryDurationMinutes` descarta horario invertido e | `src/pages/reports/useReportData.ts` |
| A-FE-20: a falha de rede/permissao ficava so no log e a tela mostrava os | `src/pages/reports/useReportData.ts` |
| no mesmo laco, com a mesma regra (deliveryDurationMinutes descarta horario | `src/pages/reports/useReportData.ts` |
| * Item 617: pai apenas para o atalho rapido do breadcrumb (irma de negocio em | `src/routes/route-config.ts` |
| * Item 617: quantos atalhos a trilha mostra no maximo. */ | `src/routes/route-config.ts` |
| mesmo pai de atalho; no maximo `MAX_ACOES_RAPIDAS`. Antes era um record | `src/routes/route-config.ts` |
| * Papel minimo exigido pelo `ProtectedRoute` do `App.tsx`. */ | `src/routes/route-config.ts` |
| Item 51: papel minimo viewer. | `src/routes/route-config.ts` |
| * Somente admin, com o segundo fator obrigatorio (etapa 37). */ | `src/routes/route-config.ts` |
| * Item 617: irmao de negocio que mora em outra secao (`/drivers` e resolvido em | `src/routes/route-config.ts` |
| * Item 620: a regra de "item de menu ativo" num lugar so. Antes cada menu | `src/routes/route-config.ts` |
| resposta no maximo de linhas (1000) sem devolver erro. Acima disso o mapa | `src/services/drivers.ts` |
| corta a resposta no maximo de linhas sem erro, entao nenhuma pagina pode ser | `src/services/drivers.ts` |
| Falhar aqui nao pode impedir a acao em si: o desfazer degrada para devolver | `src/services/drivers.ts` |
| * Reabre a solicitacao somente se ela ainda estiver no status que a decisao deixou. */ | `src/services/drivers.ts` |
| regra continuava la (item 856). Com `.select()->count`, zero linha e erro. | `src/services/ipWhitelist.ts` |
| maximo 3 requests em vez de 20. | `src/services/navigationTelemetry.ts` |
| Falha de telemetria nunca aparece para o operador (mesma regra do web-vitals). | `src/services/navigationTelemetry.ts` |
| de tela nao pode depender da telemetria. | `src/services/navigationTelemetry.ts` |
| de crescer sem limite. | `src/services/navigationTelemetry.ts` |
| * Ids por consulta: 100 uuids cabem com folga no limite de tamanho da URL. */ | `src/services/orders.ts` |
| Pagina de 1000 em 1000 (limite padrao do PostgREST) ate o setimo lote, para | `src/services/orders.ts` |
| PostgREST devolve no maximo 1000 linhas por request. Sem paginar, o relatorio | `src/services/reportData.ts` |
| subcontava total, concluidos, cancelados, taxa no prazo e distribuicoes. | `src/services/reportData.ts` |
| * Precisão de geocodificação — mesmo vocabulário de negócio do edge. */ | `src/types/geo.ts` |
| * Presente somente quando o cliente habilita POD. */ | `src/types/lalamove.ts` |
| * JSON pointer — presente apenas em `ERR_INVALID_FIELD`. */ | `src/types/lalamove.ts` |
| Resume audio context if suspended (required by browsers) | `src/utils/alertSounds.ts` |
| Check if user has interacted with the page (required for audio) | `src/utils/alertSounds.ts` |
| * Regra de domínio (`docs/agentes/regras-dominio.md`): chamada externa passa | `src/utils/circuitBreaker.ts` |
| * Decide se o erro conta como falha da integração. Erro de negócio | `src/utils/circuitBreaker.ts` |
| (payload inválido, 4xx) não deve derrubar a integração para todos. | `src/utils/circuitBreaker.ts` |
| pode ter varias linhas. So a linha deste canal guarda a regra (liga/desliga | `supabase/functions/_shared/alert-rule.ts` |
| * Uma linha por alert_type, de forma deterministica: a do canal da regra vence | `supabase/functions/_shared/alert-rule.ts` |
| * Returns a 403 response when the caller lacks the required role. `code` | `supabase/functions/_shared/auth.ts` |
| * O role é resolvido em duas etapas, para não bloquear quem tem permissão: | `supabase/functions/_shared/auth.ts` |
| regra da RLS: admin com MFA validada na sess?o (AAL2). | `supabase/functions/_shared/auth.ts` |
| // Ficam fora do `contract.test.ts` porque um modulo de teste nao pode ser | `supabase/functions/_shared/contract.fixtures.ts` |
| é o payload mínimo válido (ver OPTIONAL_BODY_CONTRACTS em schemas.ts). | `supabase/functions/_shared/contract.fixtures.ts` |
| * Caso de falha por contrato: payload + campo que deve aparecer em `error.fields`. */ | `supabase/functions/_shared/contract.fixtures.ts` |
| Contract Layer — Validação de schema + formato único de erro para todas as | `supabase/functions/_shared/contract.ts` |
| * Versão para a qual o integrador deve migrar. */ | `supabase/functions/_shared/contract.ts` |
| * Presente somente quando a versão usada está descontinuada. */ | `supabase/functions/_shared/contract.ts` |
| Chamador sem permissao para a acao (403) e pedido malformado sem ser | `supabase/functions/_shared/contract.ts` |
| validacao de schema (400). Os dois eram usados como literal/cast em | `supabase/functions/_shared/contract.ts` |
| validacao de schema. Mantem o mapeamento num lugar so: sem isso cada edge | `supabase/functions/_shared/contract.ts` |
| ── Resultado de validação (puro, testável) ────────────────────────────────── | `supabase/functions/_shared/contract.ts` |
| Falhas de validação usam SEMPRE status 422 e o formato único de erro. | `supabase/functions/_shared/contract.ts` |
| * Mesma validação de `parseJsonBody`, mas sobre um corpo JÁ LIDO. Usada pelos | `supabase/functions/_shared/contract.ts` |
| 2. UMA VEZ POR ESTADO. A chave de negocio e `lalamove:corrida:<id>:<status>`; | `supabase/functions/_shared/corridaEventos.ts` |
| * Chave de negocio do evento (formato livre por tipo; ver `chaveNegocio.ts` do kit). */ | `supabase/functions/_shared/corridaEventos.ts` |
| enquanto nenhum sistema assina `corrida.status`, e o chamador nao deve | `supabase/functions/_shared/corridaEventos.ts` |
| timeout e PostgREST sem banco. Erro de dado, permissao ou schema se repete | `supabase/functions/_shared/dbError.ts` |
| ficam em `rules`, para o schema nao virar uma copia da validacao. | `supabase/functions/_shared/describe.ts` |
| * Publica de proposito: o corpo sao os schemas do payload, sem dado de negocio, | `supabase/functions/_shared/describe.ts` |
| O codigo acompanha o status: era 401 carregando `code: "FORBIDDEN"` e texto | `supabase/functions/_shared/dispatcher.ts` |
| O chamador deve tratar como falha do envio (devolver `success: false` ou | `supabase/functions/_shared/emailSender.ts` |
| (`properties.coordinates.accuracy`) para o vocabulario de negocio `GeoPrecision`. | `supabase/functions/_shared/geo-precision.ts` |
| * Mapeamento oficial Mapbox Geocoding v6 `accuracy` -> precisao de negocio. */ | `supabase/functions/_shared/geo-precision.ts` |
| * `true` somente quando o dado tem no maximo `maxAgeMin` minutos. */ | `supabase/functions/_shared/guardian-freshness.ts` |
| * `true` somente quando o tracking foi atualizado dentro da janela aceitavel. | `supabase/functions/_shared/guardian-freshness.ts` |
| * fetch com prazo. Um provedor pendurado (e-mail, Slack, Bitrix24, n8n, | `supabase/functions/_shared/http.ts` |
| WhatsApp) sem `AbortController` trava a edge function ate o limite da | `supabase/functions/_shared/http.ts` |
| * Etapa 183: prazo em chamada de terceiro. | `supabase/functions/_shared/httpTimeout.ts` |
| invocacao ate o limite de parede da plataforma — e, onde existe retry, cada | `supabase/functions/_shared/httpTimeout.ts` |
| de prazo curto nao anula o cancelamento do chamador nem vice-versa. | `supabase/functions/_shared/httpTimeout.ts` |
| `ratelimits-limit-{endpoint}` / `ratelimits-remaining-{endpoint}` / | `supabase/functions/_shared/lalamove-rate-limits.ts` |
| … +323 linhas — lista completa em `context.json` | |
