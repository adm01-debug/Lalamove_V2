# 07 · REGRAS DE NEGÓCIO

> Gerado automaticamente por AI Context Sync v1.3.2 · commit `05d9dd7825` · branch `main` · 2026-12-08 22:35 UTC
> Não edite à mão — regras humanas vão em `manual/`.

## A. Regras escritas por humanos (`manual/` — prioridade máxima, nunca sobrescrito)

_Nenhum arquivo em `manual/`. Copie `manual/TEMPLATE-regras-de-negocio.md` para `manual/regras.md` e preencha._

## B. Quem pode ver/alterar o quê (RLS — conforme migrations do repo; schema real em `06`)

| Tabela | Política | Comando | Roles | Modo | USING | WITH CHECK |
|---|---|---|---|---|---|---|
| `saved_filters` | Users can insert own filters | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `saved_filters` | Users can view own filters | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `saved_filters` | Users can create own filters | INSERT | public | permissive |  | `auth.uid() = user_id` |
| `saved_filters` | Users can update own filters | UPDATE | public | permissive | `auth.uid() = user_id` |  |
| `saved_filters` | Users can delete own filters | DELETE | public | permissive | `auth.uid() = user_id` |  |
| `system_logs` | system_logs_select | SELECT | public | permissive | `auth.uid() IS NOT NULL` |  |
| `system_logs` | system_logs_insert | INSERT | public | permissive |  | `true` |
| `role_permissions` | Admins can manage role_permissions | ALL | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `rate_limit_logs` | Admins can view rate limit logs | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `blocked_ips` | Admins can manage blocked IPs | ALL | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `blocked_ips` | Managers can view blocked IPs | SELECT | public | permissive | `public.has_role(auth.uid(), 'manager')` |  |
| `ip_whitelist` | Admins can manage IP whitelist | ALL | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `ip_whitelist` | Managers can view IP whitelist | SELECT | public | permissive | `public.has_role(auth.uid(), 'manager')` |  |
| `auth_logs` | Users can view own auth logs | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `auth_logs` | Admins can view all auth logs | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `password_reset_tokens` | Users can view own reset tokens | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `email_verifications` | Users can view own verifications | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `password_reset_requests` | Admins and managers can view reset requests | SELECT | public | permissive | `has_role(auth.uid(), 'admin') OR has_role(auth.uid(), 'manager')` |  |
| `password_reset_requests` | Admins can update reset requests | UPDATE | public | permissive | `has_role(auth.uid(), 'admin')` | `has_role(auth.uid(), 'admin')` |
| `login_attempts` | Admins can delete login attempts | DELETE | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `active_tracking` | Managers can insert tracking | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `active_tracking` | Managers can update tracking | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `active_tracking` | Admins can delete tracking | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `alert_configurations` | Managers can insert alert configs | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `alert_configurations` | Managers can update alert configs | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `alert_configurations` | Admins can delete alert configs | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `alerts` | Operators can insert alerts | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `alerts` | Operators can update alerts | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `alerts` | Managers can delete alerts | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `alerts_sent` | System can insert alerts sent | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `alerts_sent` | Managers can update alerts sent | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `alerts_sent` | Admins can delete alerts sent | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `auth_logs` | Authenticated can insert auth logs | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') OR public.has_role(auth.uid(), 'viewer')` |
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
| `driver_approval_queue` | Managers can insert approvals | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `driver_approval_queue` | Managers can update approvals | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `driver_approval_queue` | Admins can delete approvals | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `driver_evaluations` | Operators can insert evaluations | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `driver_evaluations` | Managers can update evaluations | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `driver_evaluations` | Admins can delete evaluations | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `driver_incidents` | Operators can insert incidents | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `driver_incidents` | Managers can update incidents | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `driver_incidents` | Admins can delete incidents | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `driver_locations` | Operators can insert driver locations | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `driver_locations` | Operators can update driver locations | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `driver_locations` | Managers can delete driver locations | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `drivers` | Managers can insert drivers | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `drivers` | Managers can update drivers | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `drivers` | Admins can delete drivers | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `geo_blocks` | Admins can insert geo blocks | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `geo_blocks` | Admins can update geo blocks | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `geo_blocks` | Admins can delete geo blocks | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `ip_whitelist` | Admins can insert whitelist | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `ip_whitelist` | Admins can update whitelist | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `ip_whitelist` | Admins can delete whitelist | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `lalamove_orders` | Operators can insert orders | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `lalamove_orders` | Operators can update orders | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |  |
| `lalamove_orders` | Managers can delete orders | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `mfa_sessions` | Users can insert their MFA sessions | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `mfa_sessions` | Users can update their MFA sessions | UPDATE | authenticated | permissive | `auth.uid() = user_id` |  |
| `mfa_sessions` | Users can delete their MFA sessions | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `new_device_alerts` | Users can insert their device alerts | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `new_device_alerts` | Users can update their device alerts | UPDATE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `new_device_alerts` | Users can delete their device alerts | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `permissions` | Admins can insert permissions | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `permissions` | Admins can update permissions | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `permissions` | Admins can delete permissions | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `risk_rules` | Managers can insert risk rules | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |
| `risk_rules` | Managers can update risk rules | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `risk_rules` | Admins can delete risk rules | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `role_permissions` | Admins can insert role permissions | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin')` |
| `role_permissions` | Admins can update role permissions | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `role_permissions` | Admins can delete role permissions | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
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
| `lalamove_status_history` | Operators can insert status history | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `lalamove_status_history` | Managers can update status history | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `lalamove_status_history` | Admins can delete status history | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `lalamove_stops` | Operators can insert stops | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `lalamove_stops` | Managers can update stops | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `lalamove_stops` | Admins can delete stops | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `tracking_events_old` | Operators can insert tracking events | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator')` |
| `tracking_events_old` | Managers can update tracking events | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `tracking_events_old` | Admins can delete tracking events | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `rate_limit_logs` | Authenticated can insert rate limit logs | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'operator') OR public.has_role(auth.uid(), 'viewer')` |
| `password_reset_tokens` | Admins can delete reset tokens | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` |  |
| `webauthn_challenges` | Authenticated can create challenges | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `webauthn_challenges` | Authenticated can read own challenges | SELECT | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `login_attempts` | Admins can view login attempts | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `password_reset_tokens` | Users can select own reset tokens | SELECT | public | permissive | `auth.uid() = user_id` |  |
| `alerts` | Authorized roles can view alerts | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `active_tracking` | Authorized roles can view tracking | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `alerts_sent` | Authorized roles can view alerts sent | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `bitrix24_activities` | Authorized roles can view activities | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `bitrix24_stage_mappings` | Authorized roles can view stage mappings | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `bitrix24_tokens` | Only admins can view tokens | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `driver_approval_queue` | Authorized roles can view approvals | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `driver_evaluations` | Authorized roles can view evaluations | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `driver_incidents` | Authorized roles can view incidents | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `lalamove_status_history` | Authorized roles can view status history | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `risk_rules` | Authorized roles can view risk rules | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `tracking_events_old` | Authorized roles can view tracking events | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role)` |  |
| `cron_job_logs` | Admins can view cron logs | SELECT | public | permissive | `has_role(auth.uid(), 'admin'::app_role)` |  |
| `password_reset_tokens` | Authenticated can insert own reset tokens | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `drivers` | Admins managers can view all drivers | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `drivers` | Operators can view drivers limited | SELECT | authenticated | permissive | `has_role(auth.uid(), 'operator'::app_role)` |  |
| `lalamove_orders` | Admins managers can view all orders | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `lalamove_orders` | Operators can view orders | SELECT | authenticated | permissive | `has_role(auth.uid(), 'operator'::app_role)` |  |
| `alert_configurations` | Admins managers can view alert configs | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `driver_locations` | Admins managers can view all locations | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `driver_locations` | Operators can view active delivery locations only | SELECT | authenticated | permissive | `has_role(auth.uid(), 'operator'::app_role) AND EXISTS ( SELECT 1 FROM public.active_tracking at WHERE at.id = driver_locations.tracking_id AND at.tracking_status = 'ACTIVE' )` |  |
| `lalamove_stops` | Admins managers can view all stops | SELECT | authenticated | permissive | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)` |  |
| `lalamove_stops` | Operators can view stops limited | SELECT | authenticated | permissive | `has_role(auth.uid(), 'operator'::app_role)` |  |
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
| `lalamove_orders` | Viewers can view orders | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `drivers` | Viewers can view drivers | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `alerts` | Viewers can view alerts | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `driver_evaluations` | Viewers can view driver evaluations | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `driver_approval_queue` | Viewers can view approval queue | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `active_tracking` | Viewers can view tracking | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `lalamove_status_history` | Viewers can view status history | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `risk_rules` | Viewers can view risk rules | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `driver_incidents` | Viewers can view incidents | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
| `alert_configurations` | Viewers can view alert configs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'viewer'::app_role)` |  |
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
| `user_roles` | MFA admins can insert roles | INSERT | authenticated | permissive |  | `public.has_role(auth.uid(), 'admin') AND public.is_aal2()` |
| `user_roles` | MFA admins can update roles | UPDATE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') AND public.is_aal2()` | `public.has_role(auth.uid(), 'admin') AND public.is_aal2()` |
| `user_roles` | MFA admins can delete roles | DELETE | authenticated | permissive | `public.has_role(auth.uid(), 'admin') AND public.is_aal2()` |  |
| `bitrix24_sync` | Authorized roles can view sync data | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `webhook_events` | Authorized roles can view webhook events | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_role(auth.uid(), 'viewer')` |  |
| `user_passkeys` | Users can insert own passkeys | INSERT | authenticated | permissive |  | `auth.uid() = user_id` |
| `user_passkeys` | Users can update own passkeys | UPDATE | authenticated | permissive | `auth.uid() = user_id` | `auth.uid() = user_id` |
| `user_passkeys` | Users can delete own passkeys | DELETE | authenticated | permissive | `auth.uid() = user_id OR public.has_role(auth.uid(), 'admin')` |  |
| `permissions` | Authorized roles can view permissions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
| `role_permissions` | Authorized roles can view role_permissions | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager')` |  |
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
| `contacts` | Users manage their own contacts | ALL | public | permissive | `auth.uid() = owner_id` | `auth.uid() = owner_id` |
| `mcp_diagnostics_grants` | Admins manage diagnostics grants | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin')` | `public.has_role(auth.uid(), 'admin')` |
| `user_roles` | Service role full access user_roles | ALL | service_role | permissive | `true` | `true` |
| `query_telemetry` | System can insert telemetry | INSERT | authenticated | permissive |  | `has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR public.can_run_db_diagnostics(auth.uid())` |
| `lalamove_webhook_config` | Admins manage webhook config | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` | `public.has_role(auth.uid(), 'admin'::app_role)` |
| `bitrix24_spa_sync` | Admin manager view spa sync | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role) OR public.has_role(auth.uid(), 'manager'::app_role)` |  |
| `job_queue` | Service role full access | ALL | service_role | permissive | `true` | `true` |
| `job_queue` | Admins view jobs | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::app_role)` |  |
| `order_geo_events` | order_geo_events_read | SELECT | public | permissive | `auth.role() = 'authenticated'` |  |
| `geo_usage` | geo_usage_read_manager | SELECT | public | permissive | `public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'manager') OR public.has_permission(auth.uid(), 'maps.usage.read')` |  |
| `notification_optouts` | admin gerencia opt-outs | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `notification_optouts` | service role escreve opt-outs | ALL | service_role | permissive | `true` | `true` |
| `notification_messages` | operator le ledger de mensagens | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `notification_messages` | service role escreve ledger de mensagens | ALL | service_role | permissive | `true` | `true` |
| `messaging_settings` | equipe le configuracao de mensageria | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `messaging_settings` | admin edita configuracao de mensageria | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `messaging_settings` | service role gerencia configuracao de mensageria | ALL | service_role | permissive | `true` | `true` |
| `message_templates` | equipe le templates | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `message_templates` | admin edita templates | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `message_templates` | service role gerencia templates | ALL | service_role | permissive | `true` | `true` |
| `notification_routes` | equipe le rotas de notificacao | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `notification_routes` | admin edita rotas de notificacao | ALL | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role)` | `public.has_role(auth.uid(), 'admin'::public.app_role)` |
| `notification_routes` | service role gerencia rotas de notificacao | ALL | service_role | permissive | `true` | `true` |
| `messaging_usage` | equipe le uso de mensageria | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `messaging_usage` | service role escreve uso de mensageria | ALL | service_role | permissive | `true` | `true` |
| `lalamove_uapi_snapshot` | equipe le snapshot uapi | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'operator'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role) OR public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `lalamove_uapi_snapshot` | service role escreve snapshot uapi | ALL | service_role | permissive | `true` | `true` |
| `audit_log` | audit_log_insert | INSERT | authenticated | permissive |  | `user_id = auth.uid()` |
| `audit_log` | audit_log_select | SELECT | authenticated | permissive | `public.has_role(auth.uid(), 'admin'::public.app_role) OR public.has_role(auth.uid(), 'manager'::public.app_role)` |  |
| `user_roles` | Users can view own roles | SELECT | authenticated | permissive | `auth.uid() = user_id or public.has_role(auth.uid(), 'admin'::public.app_role)` |  |
| `ext_empresas` | Cadastros externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_contatos` | Contatos externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_transportadoras` | Transportadoras externas: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_fornecedores` | Fornecedores externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_colaboradores` | Colaboradores externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_cargos` | Cargos externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |
| `ext_departamentos` | Departamentos externos: leitura autenticada | SELECT | authenticated | permissive | `true` |  |

## C. Restrições de dados (obrigatório / único / default / CHECK / FK / calculada)

| Tabela | Coluna | Regra |
|---|---|---|
| `saved_filters` | `id` | PK; default gen_random_uuid() |
| `saved_filters` | `user_id` | FK → users.id ON DELETE CASCADE |
| `saved_filters` | `entity_type` | obrigatório |
| `saved_filters` | `name` | obrigatório |
| `saved_filters` | `filters` | obrigatório |
| `saved_filters` | `is_default` | default false |
| `saved_filters` | `created_at` | default NOW() |
| `saved_filters` | `updated_at` | default NOW() |
| `saved_filters` | `(tabela)` | CONSTRAINT unique_filter_name_per_user UNIQUE (user_id, entity_type, name) |
| `drivers` | `id` | PK; default gen_random_uuid() |
| `drivers` | `lalamove_id` | único |
| `drivers` | `name` | obrigatório |
| `drivers` | `vehicle_type` | default 'MOTORCYCLE' |
| `drivers` | `risk_score` | default 5.0; CHECK risk_score >= 0 AND risk_score <= 10 |
| `drivers` | `status` | default 'PENDING_APPROVAL' |
| `drivers` | `total_deliveries` | default 0 |
| `drivers` | `completed_deliveries` | default 0 |
| `drivers` | `rating` | default 5.0; CHECK rating >= 0 AND rating <= 5 |
| `drivers` | `created_at` | default now() |
| `drivers` | `updated_at` | default now() |
| `drivers` | `failed_deliveries` | default 0 |
| `drivers` | `whatsapp_status` | default 'unknown' |
| `lalamove_orders` | `id` | PK; default gen_random_uuid() |
| `lalamove_orders` | `lalamove_id` | obrigatório; único |
| `lalamove_orders` | `status` | default 'PENDING' |
| `lalamove_orders` | `pickup_address` | default '' |
| `lalamove_orders` | `delivery_address` | default '' |
| `lalamove_orders` | `scheduled_at` | default now() |
| `lalamove_orders` | `auto_notify_supplier` | default false |
| `lalamove_stops` | `id` | PK; default gen_random_uuid() |
| `lalamove_stops` | `order_id` | obrigatório; FK → lalamove_orders.id ON DELETE CASCADE |
| `lalamove_stops` | `stop_index` | obrigatório |
| `lalamove_stops` | `address` | default '' |
| `lalamove_status_history` | `id` | PK; default gen_random_uuid() |
| `lalamove_status_history` | `order_id` | obrigatório; FK → lalamove_orders.id ON DELETE CASCADE |
| `lalamove_status_history` | `status` | obrigatório |
| `lalamove_status_history` | `metadata` | default '{}' |
| `lalamove_status_history` | `created_at` | default now() |
| `driver_incidents` | `id` | PK; default gen_random_uuid() |
| `driver_incidents` | `driver_id` | obrigatório; FK → drivers.id ON DELETE CASCADE |
| `driver_incidents` | `order_id` | FK → lalamove_orders.id ON DELETE SET NULL |
| `driver_incidents` | `type` | obrigatório |
| `driver_incidents` | `severity` | default 'LOW' |
| `driver_incidents` | `description` | obrigatório |
| `driver_incidents` | `metadata` | default '{}' |
| `driver_incidents` | `created_at` | default now() |
| `driver_incidents` | `(tabela)` | constraint driver_incidents_resolution_consistency CHECK ( (resolved IS NOT TRUE AND resolved_at IS NULL) OR (resolved IS TRUE) ) |
| `driver_approval_queue` | `id` | PK; default gen_random_uuid() |
| `driver_approval_queue` | `driver_id` | obrigatório; FK → drivers.id ON DELETE CASCADE |
| `driver_approval_queue` | `order_id` | obrigatório; FK → lalamove_orders.id ON DELETE CASCADE |
| `driver_approval_queue` | `status` | default 'PENDING' |
| `driver_approval_queue` | `risk_score` | obrigatório |
| `driver_approval_queue` | `risk_factors` | default '{}' |
| `driver_approval_queue` | `requested_at` | default now() |
| `driver_approval_queue` | `approval_priority` | default 'MEDIUM' |
| `driver_approval_queue` | `(tabela)` | constraint driver_approval_queue_risk_score_range CHECK (risk_score >= 0 AND risk_score <= 100), ADD CONSTRAINT driver_approval_queue_priority_non_negative CHECK (priority IS NULL OR priority >= 0) |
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
| `alerts_sent` | `id` | PK; default gen_random_uuid() |
| `alerts_sent` | `alert_id` | obrigatório; FK → alerts.id ON DELETE CASCADE |
| `alerts_sent` | `channel` | obrigatório |
| `alerts_sent` | `recipient` | obrigatório |
| `alerts_sent` | `status` | default 'pending' |
| `alerts_sent` | `metadata` | default '{}' |
| `alerts_sent` | `created_at` | default now() |
| `alert_configurations` | `id` | PK; default gen_random_uuid() |
| `alert_configurations` | `alert_type` | obrigatório |
| `alert_configurations` | `channel` | obrigatório |
| `alert_configurations` | `is_enabled` | default true |
| `alert_configurations` | `recipients` | default '{}' |
| `alert_configurations` | `config` | default '{}' |
| `alert_configurations` | `created_at` | default now() |
| `alert_configurations` | `updated_at` | default now() |
| `alert_configurations` | `dedup_window_seconds` | default 300 |
| `alert_configurations` | `(tabela)` | UNIQUE(alert_type, channel) |
| `alert_configurations` | `(tabela)` | constraint alert_configurations_min_interval_non_negative CHECK (min_interval_seconds IS NULL OR min_interval_seconds >= 0) |
| `alert_configurations` | `(tabela)` | constraint alert_configurations_dedup_window_non_negative CHECK (dedup_window_seconds >= 0) |
| `alert_configurations` | `(tabela)` | constraint alert_configurations_escalation_after_positive CHECK (escalation_after_seconds > 0) |
| `alert_configurations` | `(tabela)` | constraint alert_configurations_fallback_channel_valid CHECK (fallback_channel IS NULL OR fallback_channel IN ('whatsapp','email','slack','sms','bitrix24','n8n')) |
| `webhook_events` | `id` | PK; default gen_random_uuid() |
| `webhook_events` | `event_type` | obrigatório |
| `webhook_events` | `raw_payload` | obrigatório |
| `webhook_events` | `processed` | default FALSE |
| `webhook_events` | `received_at` | default NOW() |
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
| `bitrix24_sync` | `id` | PK; default gen_random_uuid() |
| `bitrix24_sync` | `order_id` | FK → lalamove_orders.id ON DELETE CASCADE |
| `bitrix24_sync` | `deal_id` | obrigatório |
| `bitrix24_sync` | `last_synced_at` | default now() |
| `bitrix24_sync` | `sync_status` | default 'pending' |
| `bitrix24_sync` | `created_at` | default now() |
| `bitrix24_sync` | `updated_at` | default now() |
| `bitrix24_sync` | `(tabela)` | constraint bitrix24_sync_order_id_key UNIQUE (order_id) |
| `bitrix24_activities` | `id` | PK; default gen_random_uuid() |
| `bitrix24_activities` | `order_id` | FK → lalamove_orders.id ON DELETE CASCADE |
| `bitrix24_activities` | `deal_id` | obrigatório |
| `bitrix24_activities` | `activity_id` | obrigatório |
| `bitrix24_activities` | `activity_type` | obrigatório |
| `bitrix24_activities` | `subject` | obrigatório |
| `bitrix24_activities` | `created_at` | default now() |
| `bitrix24_tokens` | `id` | PK; default gen_random_uuid() |
| `bitrix24_tokens` | `access_token` | obrigatório |
| `bitrix24_tokens` | `refresh_token` | obrigatório |
| `bitrix24_tokens` | `expires_at` | obrigatório |
| `bitrix24_tokens` | `domain` | obrigatório |
| `bitrix24_tokens` | `created_at` | default now() |
| `bitrix24_tokens` | `updated_at` | default now() |
| `bitrix24_stage_mappings` | `id` | PK; default gen_random_uuid() |
| `bitrix24_stage_mappings` | `lalamove_status` | obrigatório; único |
| `bitrix24_stage_mappings` | `bitrix_stage_id` | obrigatório |
| `bitrix24_stage_mappings` | `created_at` | default now() |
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
| `user_roles` | `role` | default 'viewer' |
| `user_roles` | `assigned_at` | default now() |
| `user_roles` | `is_active` | default true |
| `user_roles` | `created_at` | default now() |
| `user_roles` | `updated_at` | default now() |
| `user_roles` | `(tabela)` | UNIQUE (user_id, role) |
| `permissions` | `id` | PK; default gen_random_uuid() |
| `permissions` | `name` | obrigatório; único |
| `permissions` | `module` | obrigatório |
| `permissions` | `action` | obrigatório |
| `permissions` | `created_at` | default now() |
| `role_permissions` | `id` | PK; default gen_random_uuid() |
| `role_permissions` | `role` | obrigatório |
| `role_permissions` | `permission_id` | FK → permissions.id ON DELETE CASCADE |
| `role_permissions` | `created_at` | default now() |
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
| `ip_whitelist` | `is_active` | default true |
| `ip_whitelist` | `created_at` | default now() |
| `ip_whitelist` | `updated_at` | default now() |
| `mfa_sessions` | `id` | PK; default gen_random_uuid() |
| `mfa_sessions` | `user_id` | obrigatório; FK → users.id ON DELETE CASCADE |
| `mfa_sessions` | `aal_level` | obrigatório |
| `mfa_sessions` | `created_at` | default now() |
| `mfa_sessions` | `verified` | default false |
| `mfa_sessions` | `expires_at` | default (now() |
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
| `user_devices` | `device_fingerprint` | obrigatório |
| `user_devices` | `is_trusted` | default false |
| `user_devices` | `first_seen_at` | default now() |
| `user_devices` | `last_seen_at` | default now() |
| `user_devices` | `created_at` | default now() |
| `user_devices` | `(tabela)` | UNIQUE(user_id, device_fingerprint) |
| `new_device_alerts` | `id` | PK; default gen_random_uuid() |
| `new_device_alerts` | `user_id` | obrigatório |
| `new_device_alerts` | `device_id` | FK → user_devices.id ON DELETE CASCADE |
| `new_device_alerts` | `email_sent` | default false |
| `new_device_alerts` | `created_at` | default now() |
| `user_passkeys` | `id` | PK; default gen_random_uuid() |
| `user_passkeys` | `user_id` | obrigatório |
| `user_passkeys` | `credential_id` | obrigatório; único |
| `user_passkeys` | `public_key` | obrigatório |
| `user_passkeys` | `counter` | default 0 |
| `user_passkeys` | `backed_up` | default false |
| `user_passkeys` | `created_at` | default now() |
| `user_passkeys` | `(tabela)` | CONSTRAINT user_passkeys_user_id_fkey FOREIGN KEY (user_id) REFERENCES auth.users(id) ON DELETE CASCADE |
| `webauthn_challenges` | `id` | PK; default gen_random_uuid() |
| `webauthn_challenges` | `challenge` | obrigatório |
| `webauthn_challenges` | `type` | obrigatório; CHECK type IN ('registration', 'authentication') |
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
| `login_attempts` | `email` | obrigatório |
| `login_attempts` | `attempt_count` | default 1 |
| `login_attempts` | `first_attempt_at` | default now() |
| `login_attempts` | `last_attempt_at` | default now() |
| `login_attempts` | `created_at` | default now() |
| `login_attempts` | `is_suspicious` | default false |
| … +312 linhas — lista completa em `context.json` | | |

## D. Automações no banco (triggers e funções — regras que rodam sozinhas)

| Trigger | Quando | Tabela | Executa | Condição |
|---|---|---|---|---|
| trigger_saved_filters_updated_at | BEFORE UPDATE | `saved_filters` | `update_saved_filters_updated_at` |  |
| trigger_single_default_filter | BEFORE INSERT OR UPDATE OF IS_DEFAULT | `saved_filters` | `ensure_single_default_filter` | `NEW.is_default = true` |
| update_saved_filters_updated_at | BEFORE UPDATE | `saved_filters` | `update_updated_at_column` |  |
| update_drivers_updated_at | BEFORE UPDATE | `drivers` | `update_updated_at_column` |  |
| update_orders_updated_at | BEFORE UPDATE | `lalamove_orders` | `update_updated_at_column` |  |
| update_alert_config_updated_at | BEFORE UPDATE | `alert_configurations` | `update_updated_at_column` |  |
| update_risk_rules_updated_at | BEFORE UPDATE | `risk_rules` | `update_updated_at_column` |  |
| update_bitrix24_sync_updated_at | BEFORE UPDATE | `bitrix24_sync` | `update_updated_at_column` |  |
| update_bitrix24_tokens_updated_at | BEFORE UPDATE | `bitrix24_tokens` | `update_updated_at_column` |  |
| on_order_status_change_sync_bitrix24 | AFTER UPDATE OF STATUS | `lalamove_orders` | `trigger_bitrix24_sync` |  |
| audit_drivers_trigger | AFTER UPDATE | `drivers` | `audit_driver_changes` |  |
| trigger_job_queue_updated_at | BEFORE UPDATE | `job_queue` | `update_job_queue_updated_at` |  |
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

Erros lançados por funções SQL (`RAISE EXCEPTION` = regra de negócio no banco):

| Função | Mensagem | Origem |
|---|---|---|
| `get_cron_jobs_health` | Acesso negado: requer papel de administrador | `supabase/migrations/20260711194632_e6def1eb-1b3c-487f-978f-b0774a8201af.sql` |
| `get_contract_v1_sunset_readiness` | Acesso negado: requer papel de administrador | `supabase/migrations/20260712194831_1bd67c8e-482f-4a15-abfc-6f3986b33611.sql` |
| `acknowledge_alert` | Acesso negado | `supabase/migrations/20260712221144_f9eda2dc-4805-4cce-b99b-e3d2826ca6cb.sql` |
| `mcp_introspect` | Acesso negado: requer papel admin ou concessão de diagnóstico | `supabase/migrations/20260813125422_795480be-987b-45ae-8e7f-e81ab020ce23.sql` |
| `mcp_introspect` | Schema não permitido: % | `supabase/migrations/20260813125422_795480be-987b-45ae-8e7f-e81ab020ce23.sql` |
| `mcp_introspect` | Parâmetro "table" obrigatório | `supabase/migrations/20260813125422_795480be-987b-45ae-8e7f-e81ab020ce23.sql` |
| `mcp_introspect` | Parâmetro "table" obrigatório | `supabase/migrations/20260813125422_795480be-987b-45ae-8e7f-e81ab020ce23.sql` |
| `mcp_introspect` | Parâmetros "table" e "column" obrigatórios | `supabase/migrations/20260813125422_795480be-987b-45ae-8e7f-e81ab020ce23.sql` |
| `mcp_introspect` | Operação não permitida: % | `supabase/migrations/20260813125422_795480be-987b-45ae-8e7f-e81ab020ce23.sql` |
| `invoke_edge` | invoke_edge: nome de funcao invalido: % | `supabase/migrations/20261128150000_cron_invoke_edge_vault.sql` |
| `get_cron_jobs_status` | get_cron_jobs_status: acesso restrito a administradores | `supabase/migrations/20261128150000_cron_invoke_edge_vault.sql` |
| `refresh_cache_view` | Acesso negado: refresh de cache requer papel manager ou admin | `supabase/migrations/20261128210000_refresh_cache_view_guarda_papel.sql` |
| `admin_list_user_roles` | gestao de papeis exige admin com MFA validada (aal2) | `supabase/migrations/20261203190000_user_roles_gestao_com_mfa.sql` |
| `admin_assign_user_role` | gestao de papeis exige admin com MFA validada (aal2) | `supabase/migrations/20261203190000_user_roles_gestao_com_mfa.sql` |
| `admin_assign_user_role` | usuario nao encontrado: informe uuid ou e-mail cadastrado | `supabase/migrations/20261203190000_user_roles_gestao_com_mfa.sql` |
| `admin_revoke_user_role` | gestao de papeis exige admin com MFA validada (aal2) | `supabase/migrations/20261203190000_user_roles_gestao_com_mfa.sql` |
| `admin_revoke_user_role` | papel % nao encontrado para o usuario | `supabase/migrations/20261203190000_user_roles_gestao_com_mfa.sql` |
| `get_http_cron_health` | Acesso negado: requer papel de administrador | `supabase/migrations/20261204130000_http_cron_health.sql` |
| `get_http_cron_health` | Janela invalida: use um intervalo positivo | `supabase/migrations/20261204130000_http_cron_health.sql` |
| `get_http_cron_health` | Janela maxima de 6 horas: o pg_net purga net._http_response antes disso | `supabase/migrations/20261204130000_http_cron_health.sql` |
| `aprovar_motorista_da_fila` | aprovacao exige usuario autenticado | `supabase/migrations/20261208090000_aprovacao_motorista_transacional.sql` |
| `aprovar_motorista_da_fila` | motorista nao esta mais aguardando aprovacao | `supabase/migrations/20261208090000_aprovacao_motorista_transacional.sql` |
| `rejeitar_motorista_da_fila` | rejeicao exige usuario autenticado | `supabase/migrations/20261208090000_aprovacao_motorista_transacional.sql` |
| `rejeitar_motorista_da_fila` | motorista nao esta mais aguardando aprovacao | `supabase/migrations/20261208090000_aprovacao_motorista_transacional.sql` |
| `classificar_motorista_da_fila` | classificacao exige usuario autenticado | `supabase/migrations/20261208090000_aprovacao_motorista_transacional.sql` |
| `classificar_motorista_da_fila` | motorista nao esta mais aguardando aprovacao | `supabase/migrations/20261208090000_aprovacao_motorista_transacional.sql` |
| `assert_true` | FALHOU: % | `supabase/tests/02_scenarios.sql` |

## E. Estados, máquinas de estado e transições

### E.1 Colunas de status no banco

| Tabela | Coluna | Valores permitidos (enum/CHECK) | Default |
|---|---|---|---|
| `drivers` | `status` | `APPROVED`, `PENDING_APPROVAL`, `BLOCKED`, `WHITELIST`, `BLACKLIST` | `PENDING_APPROVAL` |
| `drivers` | `whatsapp_status` | **livre (sem enum/CHECK)** | `unknown` |
| `lalamove_orders` | `status` | `PENDING`, `MATCHED`, `ON_GOING`, `PICKED_UP`, `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED` | `PENDING` |
| `lalamove_orders` | `lalamove_status` | **livre (sem enum/CHECK)** |  |
| `lalamove_status_history` | `status` | `PENDING`, `MATCHED`, `ON_GOING`, `PICKED_UP`, `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED` |  |
| `lalamove_status_history` | `old_status` | **livre (sem enum/CHECK)** |  |
| `driver_approval_queue` | `status` | `PENDING`, `APPROVED`, `REJECTED` | `PENDING` |
| `active_tracking` | `tracking_status` | **livre (sem enum/CHECK)** | `ACTIVE` |
| `alerts_sent` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `bitrix24_sync` | `sync_status` | **livre (sem enum/CHECK)** | `pending` |
| `bitrix24_stage_mappings` | `lalamove_status` | **livre (sem enum/CHECK)** |  |
| `bitrix24_stage_mappings` | `bitrix_stage_name` | **livre (sem enum/CHECK)** |  |
| `job_queue` | `status` | **livre (sem enum/CHECK)** | `pending` |
| `password_reset_requests` | `status` | `approved`, `pending`, `rejected` | `pending` |
| `lalamove_stop_proofs` | `pod_status` | `NOT_REQUIRED`, `delivered`, `failed`, `pending` |  |
| `lalamove_stop_proofs` | `pop_status` | `NOT_REQUIRED`, `failed`, `pending`, `picked_up` |  |
| `lalamove_stop_proofs` | `delivery_code_status` | **livre (sem enum/CHECK)** |  |
| `lalamove_rate_limits` | `status` | **livre (sem enum/CHECK)** |  |
| `bitrix24_spa_sync` | `last_stage` | **livre (sem enum/CHECK)** |  |
| `bitrix24_spa_sync` | `sync_status` | `error`, `pending`, `success` | `pending` |
| `order_geo_events` | `notification_status` | `cancelled`, `deferred`, `failed`, `no_recipient`, `queued`, `sent`, `skipped` | `queued` |
| `cache_refresh_log` | `status` | `failed`, `running`, `success` | `running` |
| `notification_messages` | `status` | `delivered`, `expired`, `failed`, `queued`, `read`, `sent`, `suppressed`, `uncertain` | `queued` |
| `ext_empresas` | `status` | **livre (sem enum/CHECK)** |  |
| `ext_colaboradores` | `status` | **livre (sem enum/CHECK)** |  |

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
| `type` | `DRIVER_STOPPED` | compara, escreve, filtra | `src/hooks/usePredictiveAnalysis.ts`<br>`supabase/functions/check-driver-alerts/index.ts` |
| `type` | `Feature` | escreve | `src/components/map/OrderTrackingMap.tsx`<br>`src/components/map/hooks/useMapMarkers.ts`<br>`src/components/map/liveMap/useMapSelection.ts`<br>`src/components/map/mapLayers.ts`<br>`src/components/reports/GeoHeatmap.tsx`<br>… +2 |
| `type` | `FeatureCollection` | escreve | `src/components/map/OrderTrackingMap.tsx`<br>`src/components/map/mapLayers.ts`<br>`src/components/reports/GeoHeatmap.tsx`<br>`src/hooks/mapbox/types.ts`<br>`src/pages/HeatmapPage.tsx` |
| `type` | `GEO_BUDGET_WARNING` | escreve | `supabase/functions/geo-gateway/index.ts` |
| `type` | `GET_VERSION` | compara, escreve | `public/sw.js`<br>`src/hooks/useServiceWorker.ts` |
| `type` | `INTEGRATION_FAILURE` | escreve, filtra | `supabase/functions/geo-gateway/error-monitor.ts`<br>`supabase/functions/lalamove-gateway/index.ts`<br>`supabase/functions/lalamove-token-refresh/index.ts`<br>`supabase/functions/rotate-tokens/index.ts` |
| `type` | `LineString` | escreve | `src/components/map/hooks/useMapMarkers.ts`<br>`src/components/map/mapLayers.ts`<br>`src/hooks/mapbox/helpers.ts`<br>`src/hooks/useMapbox.ts` |
| `type` | `MISSING_POD` | escreve, filtra | `supabase/functions/check-driver-alerts/index.ts` |
| `type` | `MOTORCYCLE` | compara | `src/components/map/MapLegend.tsx` |
| `type` | `Moto` | compara | `src/pages/reports/ReportDistributionTab.tsx` |
| `type` | `ORDER_CANCELLED` | escreve | `supabase/functions/lalamove-api/index.ts` |
| `type` | `Point` | compara, escreve | `src/components/map/OrderTrackingMap.tsx`<br>`src/components/orders/AddressAutocomplete.tsx`<br>`src/components/reports/GeoHeatmap.tsx`<br>`src/hooks/mapbox/helpers.ts`<br>`src/pages/HeatmapPage.tsx` |
| `type` | `Polygon` | escreve | `src/components/map/liveMap/useMapSelection.ts`<br>`src/components/map/mapLayers.ts`<br>`src/hooks/mapbox/types.ts` |
| `type` | `ROUTE_DEVIATION` | compara, escreve, filtra | `src/hooks/usePredictiveAnalysis.ts`<br>`supabase/functions/check-driver-alerts/index.ts` |
| `type` | `SKIP_WAITING` | compara, escreve | `public/sw.js`<br>`src/hooks/useServiceWorker.ts` |
| `type` | `STOP` | escreve | `supabase/functions/_shared/contract.fixtures.ts` |
| `type` | `SUPPLIER_DELAY_NOTICE` | escreve | `supabase/functions/check-driver-alerts/index.ts` |
| `type` | `TEST` | escreve | `supabase/functions/test-notification/index.ts` |
| `type` | `TRUCK` | compara | `src/components/map/MapLegend.tsx` |
| `type` | `VAN` | compara | `src/components/map/MapLegend.tsx` |
| `type` | `Van` | compara | `src/pages/reports/ReportDistributionTab.tsx` |
| `type` | `alert` | compara, escreve | `src/components/CommandPaletteEnhanced.tsx`<br>`src/components/ui/activity-timeline.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/usePushNotifications.ts`<br>`src/hooks/useRealtimeSubscriptions.ts`<br>… +2 |
| `type` | `all` | compara | `src/components/ui/activity-timeline.tsx` |
| `type` | `approval` | compara, escreve | `src/components/CommandPaletteEnhanced.tsx`<br>`src/components/ui/activity-timeline.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/usePushNotifications.ts`<br>`src/pages/dashboard/useDashboardDerived.ts` |
| `type` | `area_hotspot` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `authentication` | compara, escreve | `supabase/functions/passkey-login/index.ts`<br>`supabase/functions/passkey-login/verify.ts` |
| `type` | `auto_status_update` | escreve | `supabase/functions/bitrix24-process-queue/concurrency.ts`<br>`supabase/functions/bitrix24-process-queue/index.ts` |
| `type` | `beep` | escreve | `src/hooks/useSoundSettings.ts` |
| `type` | `bitrix_sync` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `block` | escreve | `src/components/drivers/BulkActions.tsx` |
| `type` | `blocked_ip` | compara, escreve | `src/hooks/useSecurityPushNotifications.ts` |
| `type` | `capacity_issue` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `chime` | escreve | `src/hooks/useSoundSettings.ts` |
| `type` | `circle` | escreve | `src/components/map/OrderTrackingMap.tsx`<br>`src/components/reports/GeoHeatmap.tsx` |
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
| `type` | `geojson` | escreve | `src/components/map/OrderTrackingMap.tsx`<br>`src/components/map/hooks/useMapMarkers.ts`<br>`src/components/map/mapLayers.ts`<br>`src/components/reports/GeoHeatmap.tsx`<br>`src/pages/HeatmapPage.tsx` |
| `type` | `heatmap` | escreve | `src/components/map/mapLayers.ts`<br>`src/components/reports/GeoHeatmap.tsx`<br>`src/pages/HeatmapPage.tsx` |
| `type` | `incident` | compara | `src/components/ui/activity-timeline.tsx` |
| `type` | `lalamove_sync` | compara, escreve | `supabase/functions/_shared/contract.fixtures.ts`<br>`supabase/functions/job-worker/index.ts` |
| `type` | `line` | escreve | `src/components/map/OrderTrackingMap.tsx`<br>`src/components/map/hooks/useMapMarkers.ts`<br>`src/components/map/mapLayers.ts` |
| `type` | `magiclink` | escreve | `src/hooks/useWebAuthn.ts`<br>`supabase/functions/passkey-login/index.ts` |
| `type` | `mfa_session` | escreve | `src/hooks/useSecurityPushNotifications.ts` |
| `type` | `neighborhood` | escreve | `src/hooks/mapbox/helpers.ts` |
| `type` | `network` | escreve | `src/components/orders/AddressAutocomplete.tsx` |
| `type` | `new_device` | compara, escreve | `src/hooks/useSecurityPushNotifications.ts` |
| `type` | `notification` | compara, escreve | `src/hooks/useSoundSettings.ts`<br>`supabase/functions/job-worker/index.ts`<br>`supabase/functions/send-notification/index.ts` |
| `type` | `order` | compara, escreve | `src/components/CommandPaletteEnhanced.tsx`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/usePushNotifications.ts`<br>`supabase/functions/lalamove-uapi/index.ts` |
| `type` | `ping` | escreve | `src/hooks/useSoundSettings.ts` |
| `type` | `place` | escreve | `src/hooks/mapbox/helpers.ts` |
| `type` | `pod_fetch` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `postcode` | escreve | `src/hooks/mapbox/helpers.ts` |
| `type` | `public-key` | escreve | `src/hooks/useWebAuthn.ts` |
| `type` | `quota` | compara, escreve | `src/components/orders/AddressAutocomplete.tsx` |
| `type` | `raster` | escreve | `src/components/map/mapLayers.ts` |
| `type` | `region` | escreve | `src/hooks/mapbox/helpers.ts` |
| `type` | `registration` | escreve | `src/hooks/useWebAuthn.ts` |
| `type` | `route_deviation` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `route_plan` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `silent` | escreve | `src/hooks/useSoundSettings.ts` |
| `type` | `sla_breach` | escreve | `src/hooks/usePredictiveAnalysis.ts` |
| `type` | `slack` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `spring` | escreve | `src/components/ui/dataRefreshIndicator/FloatingVariant.tsx`<br>`src/components/ui/fab-variants.tsx`<br>`src/components/ui/micro-interactions.tsx`<br>`src/components/ui/motion-variants.ts`<br>`src/components/ui/motion.tsx`<br>… +15 |
| `type` | `string` | compara | `supabase/functions/job-worker/index.ts` |
| `type` | `symbol` | escreve | `src/components/reports/GeoHeatmap.tsx` |
| `type` | `test` | escreve | `src/hooks/usePushNotifications.ts` |
| `type` | `text` | escreve | `supabase/functions/_shared/channels/sms.ts` |
| `type` | `vector` | escreve | `src/components/map/mapLayers.ts` |
| `type` | `web-vitals` | escreve | `src/utils/webVitals.ts` |
| `type` | `webhook` | compara, escreve | `src/hooks/useJobQueue.ts`<br>`supabase/functions/_shared/contract.fixtures.ts`<br>`supabase/functions/job-worker/index.ts` |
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
| `status` | `ALL` | compara | `src/hooks/useNotificationHistory.ts`<br>`src/hooks/useRecentOrders.ts`<br>`src/pages/DriversPage.tsx`<br>`src/pages/IncidentsPage.tsx`<br>`src/pages/OrdersPage.tsx` |
| `status` | `APPROVED` | compara, escreve, filtra | `src/components/drivers/DriverProfileModal.tsx`<br>`src/hooks/useApprovalActions.ts`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useDrivers.ts`<br>`src/hooks/useMetrics.ts`<br>… +5 |
| `status` | `ASSIGNING_DRIVER` | compara, escreve, filtra | `src/lib/lalamoveOrderEdit.ts`<br>`supabase/functions/lalamove-api/index.ts`<br>`supabase/functions/lalamove-webhook/index.ts` |
| `status` | `BLACKLIST` | compara, escreve | `src/components/drivers/DriverProfileModal.tsx`<br>`src/components/drivers/DriverProfileTabs.tsx`<br>`src/hooks/useDrivers.ts`<br>`src/hooks/useMetrics.ts`<br>`src/pages/drivers/DriverCard.tsx`<br>… +2 |
| `status` | `BLOCKED` | compara, escreve, filtra | `src/components/drivers/DriverProfileModal.tsx`<br>`src/hooks/useApprovalActions.ts`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useDrivers.ts`<br>`src/hooks/useMetrics.ts`<br>… +4 |
| `status` | `CANCELLED` | compara, escreve | `src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useDeliveryMetrics.ts`<br>`src/pages/reports/useReportData.ts`<br>`supabase/functions/evaluate-driver/index.ts`<br>`supabase/functions/lalamove-api/index.ts` |
| `status` | `COMPLETED` | compara, filtra | `src/components/dashboard/ordersTable/config.ts`<br>`src/hooks/useAnalyticsData.ts`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useDashboardStats.ts`<br>`src/hooks/useDeliveryHeatmapData.ts`<br>… +6 |
| `status` | `DELIVERING` | compara | `src/lib/lalamoveOrderEdit.ts` |
| `status` | `DRIVER_CHANGED` | escreve | `supabase/functions/lalamove-api/index.ts` |
| `status` | `Disponível` | compara | `src/components/ui/hover-preview.tsx` |
| `status` | `Entregue` | compara | `src/components/ui/hover-preview.tsx` |
| `status` | `FAILED` | compara | `src/pages/JobQueuePage.tsx` |
| `status` | `OK` | compara | `supabase/functions/geo-gateway/providers/google.ts` |
| `status` | `ON_GOING` | compara, escreve, filtra | `src/components/dashboard/ordersTable/OrderCard.tsx`<br>`src/components/dashboard/ordersTable/OrdersTableDesktop.tsx`<br>`src/components/dashboard/ordersTable/config.ts`<br>`src/components/orders/orderDetail/GuardianIntelligenceSection.tsx`<br>`src/hooks/useDashboardStats.ts`<br>… +5 |
| `status` | `OPEN` | compara | `src/pages/IncidentsPage.tsx` |
| `status` | `OVER_QUERY_LIMIT` | compara | `supabase/functions/geo-gateway/providers/google.ts` |
| `status` | `PENDING` | compara, escreve, filtra | `src/hooks/useApprovalActions.ts`<br>`src/hooks/useCommandPaletteSearch.ts`<br>`src/hooks/useDashboardStats.ts`<br>`src/hooks/useJobQueue.ts`<br>`src/hooks/useMetrics.ts`<br>… +8 |
| `status` | `PENDING_APPROVAL` | compara, escreve | `src/components/drivers/DriverProfileModal.tsx`<br>`src/hooks/useApprovalActions.ts`<br>`src/hooks/useDrivers.ts`<br>`src/hooks/useMetrics.ts`<br>`src/pages/drivers/DriverCard.tsx`<br>… +3 |
| `status` | `PICKED_UP` | compara, escreve | `src/components/dashboard/ordersTable/config.ts`<br>`src/lib/lalamoveOrderEdit.ts`<br>`supabase/functions/lalamove-webhook/index.ts` |
| `status` | `PROCESSING` | compara | `src/pages/JobQueuePage.tsx` |
| `status` | `REJECTED` | compara, filtra | `src/hooks/useApprovalActions.ts`<br>`src/hooks/useDeliveryMetrics.ts`<br>`src/hooks/useMetrics.ts`<br>`src/hooks/usePendingApprovals.ts`<br>`src/hooks/useRealtimeSubscriptions.ts` |
| `status` | `REQUEST_DENIED` | compara | `supabase/functions/geo-gateway/providers/google.ts` |
| `status` | `SUBSCRIBED` | compara | `src/lib/activeDeliveries.ts` |
| `status` | `WHITELIST` | compara, escreve | `src/components/drivers/DriverProfileModal.tsx`<br>`src/hooks/useDrivers.ts`<br>`src/hooks/useMetrics.ts`<br>`src/pages/drivers/DriverCard.tsx`<br>`src/pages/drivers/useDriversPageController.tsx`<br>… +1 |
| `status` | `ZERO_RESULTS` | compara | `supabase/functions/geo-gateway/providers/google.ts` |
| `status` | `all` | compara, escreve | `src/hooks/advancedReports/resumos.ts`<br>`src/hooks/advancedReports/tipos.ts`<br>`src/hooks/useMessaging.ts`<br>`src/pages/AdvancedReportsPage.tsx`<br>`src/services/passwordResetRequests.ts` |
| `status` | `approved` | compara, escreve | `src/hooks/usePasswordResetActions.ts`<br>`src/pages/PasswordResetApprovalsPage.tsx` |
| `status` | `at_risk` | compara | `src/pages/SLODashboardPage.tsx` |
| `status` | `breached` | compara | `src/pages/SLODashboardPage.tsx` |
| `status` | `completed` | compara | `src/components/ui/timeline-item.tsx` |
| `status` | `degraded` | compara, escreve | `src/hooks/healthChecks.ts`<br>`src/pages/SystemHealthPage.tsx`<br>`supabase/functions/check-external-api/classify.ts`<br>`supabase/functions/check-external-api/index.ts` |
| `status` | `delivered` | compara, escreve | `src/hooks/useNotificationHistory.ts`<br>`supabase/functions/_shared/channels/sms.ts`<br>`supabase/functions/zapp-callback/ledger.ts` |
| `status` | `down` | compara, escreve | `src/hooks/healthChecks.ts`<br>`src/pages/SystemHealthPage.tsx`<br>`supabase/functions/check-external-api/classify.ts`<br>`supabase/functions/check-external-api/index.ts` |
| `status` | `entregue` | compara | `supabase/functions/_shared/channels/sms.ts` |
| `status` | `enviado` | compara | `supabase/functions/_shared/channels/sms.ts` |
| `status` | `expired` | compara | `src/hooks/useNotificationHistory.ts` |
| `status` | `failed` | compara | `src/components/ui/timeline-item.tsx`<br>`src/hooks/useCacheViews.ts`<br>`src/hooks/useNotificationHistory.ts`<br>`src/pages/CacheMonitoringPage.tsx`<br>`supabase/functions/_shared/channels/sms.ts` |
| `status` | `falha` | compara | `supabase/functions/_shared/channels/sms.ts` |
| `status` | `fulfilled` | compara | `src/hooks/useDashboardStats.ts`<br>`src/hooks/useLalamove.ts` |
| `status` | `geocoded` | compara | `supabase/functions/job-worker/index.ts` |
| `status` | `healthy` | compara | `src/pages/SLODashboardPage.tsx` |
| `status` | `in_progress` | compara | `src/components/ui/timeline-item.tsx` |
| `status` | `invalid` | compara, escreve | `supabase/functions/_shared/messaging/notify-driver.ts`<br>`supabase/functions/job-worker/index.ts` |
| `status` | `not_found` | compara | `supabase/functions/job-worker/index.ts` |
| `status` | `number` | compara | `src/lib/geo-gateway.ts` |
| `status` | `ok` | compara, escreve | `src/hooks/useGeoAdmin.ts`<br>`src/hooks/useSystemHealthExpanded.ts`<br>`src/pages/MapsSettingsPage.tsx`<br>`src/pages/SystemHealthPage.tsx`<br>`src/pages/mapsSettings/useMapsSettingsController.ts`<br>… +2 |
| `status` | `pending` | compara, filtra | `src/components/ui/timeline-item.tsx`<br>`src/hooks/useNotificationHistory.ts`<br>`src/hooks/usePasswordResetActions.ts`<br>`src/pages/PasswordResetApprovalsPage.tsx` |
| `status` | `planned` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `queued` | compara, escreve | `src/hooks/useNotificationHistory.ts`<br>`supabase/functions/_shared/messaging/notify-driver.ts` |
| `status` | `read` | compara | `src/hooks/useNotificationHistory.ts` |
| `status` | `refreshed` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `rejected` | compara, escreve | `src/hooks/useDashboardStats.ts`<br>`src/hooks/usePasswordResetActions.ts`<br>`src/pages/PasswordResetApprovalsPage.tsx` |
| `status` | `sent` | compara, escreve | `src/hooks/useNotificationHistory.ts`<br>`supabase/functions/_shared/channels/sms.ts`<br>`supabase/functions/_shared/messaging/notify-driver.ts`<br>`supabase/functions/zapp-callback/payload.ts` |
| `status` | `skipped` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `stale` | compara | `src/pages/CacheMonitoringPage.tsx` |
| `status` | `string` | compara | `supabase/functions/lalamove-api/index.ts`<br>`supabase/functions/zapp-callback/ledger.ts` |
| `status` | `success` | compara, escreve | `src/hooks/useCacheViews.ts`<br>`src/pages/CacheMonitoringPage.tsx` |
| `status` | `suppressed` | compara, escreve | `src/hooks/useNotificationHistory.ts`<br>`supabase/functions/_shared/messaging/notify-driver.ts` |
| `status` | `synced` | escreve | `src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx` |
| `status` | `syncing` | compara | `src/components/ui/dataRefreshIndicator/SyncStatusBadge.tsx` |
| `status` | `uncertain` | compara | `src/hooks/useNotificationHistory.ts` |
| `status` | `unknown` | compara, escreve | `src/hooks/healthChecks.ts`<br>`src/pages/MapsSettingsPage.tsx`<br>`supabase/functions/_shared/messaging/notify-driver.ts`<br>`supabase/functions/check-external-api/index.ts` |
| `status` | `update_error` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `updated` | escreve | `supabase/functions/job-worker/index.ts` |
| `status` | `valid` | compara | `supabase/functions/_shared/messaging/notify-driver.ts` |
| `status` | `verified` | compara, escreve | `src/components/auth/MFASettings.tsx`<br>`src/hooks/useMFA.ts`<br>`src/pages/SecurityDashboardPage.tsx`<br>`supabase/functions/lalamove-uapi/index.ts` |
| `role` | `admin` | compara, escreve, filtra | `src/lib/roles.ts`<br>`src/pages/PermissionsPage.tsx`<br>`src/pages/ProfilePage.tsx`<br>`supabase/functions/_shared/auth.ts`<br>`supabase/functions/geo-admin/index.ts`<br>… +2 |
| `role` | `assistant` | compara, escreve | `src/components/dashboard/AIRouteChatbot.tsx` |
| `role` | `delivery_contact` | compara, escreve | `supabase/functions/job-worker/index.ts`<br>`supabase/functions/send-notification/index.ts` |
| `role` | `driver` | compara, escreve | `supabase/functions/_shared/messaging/dispatch.ts`<br>`supabase/functions/_shared/messaging/router.ts`<br>`supabase/functions/zapp-callback/ledger.ts` |
| `role` | `manager` | compara | `src/lib/roles.ts`<br>`src/pages/PermissionsPage.tsx` |
| `role` | `operator` | compara | `src/lib/roles.ts`<br>`src/pages/PermissionsPage.tsx` |
| `role` | `option` | compara | `src/components/ui/accessible-card.tsx` |
| `role` | `pickup_contact` | escreve | `supabase/functions/_shared/messaging/router.ts`<br>`supabase/functions/job-worker/index.ts` |
| `role` | `service_role` | compara | `supabase/functions/_shared/auth.ts`<br>`supabase/functions/geo-admin/index.ts`<br>`supabase/functions/geo-gateway/rate-limit.ts`<br>`supabase/functions/route-analyzer/gate.ts`<br>`supabase/functions/send-notification/index.ts`<br>… +1 |
| `role` | `string` | compara | `supabase/functions/send-notification/recipients.ts` |
| `role` | `supplier` | escreve | `supabase/functions/check-driver-alerts/index.ts`<br>`supabase/functions/lalamove-webhook/index.ts` |
| `role` | `system` | escreve | `supabase/functions/route-analyzer/index.ts` |
| `role` | `user` | compara, escreve | `src/components/dashboard/AIRouteChatbot.tsx`<br>`supabase/functions/route-analyzer/index.ts` |
| `role` | `viewer` | compara, escreve | `src/lib/roles.ts`<br>`src/pages/RolesPage.tsx` |
| `last_status` | `succeeded` | compara | `src/components/health/CronJobsHealthPanel.tsx` |
| `tracking_status` | `ACTIVE` | compara, filtra | `src/components/orders/orderDetail/useOrderDetailData.ts`<br>`src/hooks/useSLAMetrics.ts`<br>`src/lib/activeDeliveries.ts`<br>`supabase/functions/check-driver-alerts/index.ts`<br>`supabase/functions/job-worker/index.ts` |
| `tracking_status` | `INACTIVE` | compara | `src/components/map/hooks/useTrackingData.ts` |
| `notification_status` | `no_recipient` | compara | `src/components/orders/OrderGeoEvents.tsx` |
| `notification_status` | `queued` | filtra | `supabase/functions/send-notification/index.ts` |
| `state` | `current` | compara | `src/components/orders/StatusTimeline.tsx` |
| `state` | `done` | compara | `src/components/orders/StatusTimeline.tsx` |
| `state` | `installed` | compara | `src/hooks/useServiceWorker.ts` |
| `state` | `joined` | compara | `src/hooks/healthChecks.ts` |
| `state` | `suspended` | compara | `src/utils/alertSounds.ts` |
| `sync_status` | `error` | escreve | `supabase/functions/bitrix24-process-queue/index.ts` |
| `sync_status` | `pending` | escreve, filtra | `src/hooks/healthChecks.ts`<br>`src/hooks/useBitrix24.ts`<br>`supabase/functions/bitrix24-process-queue/index.ts` |
| `sync_status` | `success` | compara | `src/pages/Bitrix24Page.tsx` |
| `p_driver_status` | `BLACKLIST` | escreve | `src/hooks/useApprovalActions.ts` |
| `p_driver_status` | `WHITELIST` | escreve | `src/hooks/useApprovalActions.ts` |
| `p_queue_status` | `APPROVED` | escreve | `src/hooks/useApprovalActions.ts` |
| `p_queue_status` | `REJECTED` | escreve | `src/hooks/useApprovalActions.ts` |
| `refresh_status` | `success` | escreve | `src/hooks/useCacheViews.ts` |
| `approval_status` | `PENDING` | escreve | `src/integrations/supabase/types.ts` |
| `pop_status` | `picked_up` | escreve | `supabase/functions/lalamove-webhook/index.ts` |
| `pod_status` | `NOT_REQUIRED` | compara | `supabase/migrations/20251224181640_86877442-4075-4c58-8fcf-7a698b3af567.sql` |

### E.4 Enums e listas de valores

| Nome | Valores | Onde |
|---|---|---|
| order_status | `PENDING`, `MATCHED`, `ON_GOING`, `PICKED_UP`, `COMPLETED`, `CANCELLED`, `REJECTED`, `EXPIRED` | banco |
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
| RasterProvider | osm \| esri-sat | `src/components/map/mapLayers.ts` |
| MarkerDensity | comfortable \| compact | `src/components/map/markerFactories.ts` |
| StatusFilter | ALL \| IN_TRANSIT \| STOPPED \| OFF_ROUTE | `src/components/map/types.ts` |
| EtaTrend | improving \| worsening \| stable | `src/components/map/hooks/useMapAlerts.ts` |
| ArquivoRejeitado | grande \| tipo | `src/components/orders/csvImport.ts` |
| ID_COLUMNS | 'orderId', 'order_id', 'OrderID', 'ID', 'id', 'lalamove_id', 'Número do Pedido', 'Order Number', | `src/components/orders/csvImport.ts` |
| CSV_MIME_TIPOS | 'text/csv', 'text/plain', 'application/vnd.ms-excel' | `src/components/orders/csvImport.ts` |
| Step | form \| quoting \| quoted \| creating \| done | `src/components/orders/newOrder/tipos.ts` |
| HeatmapMetric | volume \| cost \| delay | `src/components/reports/GeoHeatmap.tsx` |
| ContractName | lalamove-webhook \| evaluate-driver \| send-notification \| new-device-alert \| passkey-login \| route-analyzer \| check-external-api \| test-notification \| geo-gateway \| bitrix24-process-queue \| bitrix24-sync \| check-driver-alerts \| escalate-alerts \| external-companies \| external-db-bridge \| get-mapbox-token \| lalamove-gateway \| lalamove-token-refresh \| llm-wh \| mcp-query \| rotate-tokens \| simulate-driver-movement \| job-worker \| lalamove-api \| lalamove-uapi \| geo-admin \| login-guard | `src/contracts/schemas.generated.ts` |
| HealthStatus | ok \| degraded \| down \| unknown | `src/hooks/healthChecks.ts` |
| ThemeMode | light \| dark \| auto \| scheduled | `src/hooks/themeSettings.ts` |
| MotionPreference | auto \| on \| off | `src/hooks/useAccessibilitySettings.ts` |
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
| GeoFunction | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| validate \| isochrone \| optimization \| tilequery | `src/hooks/useGeoAdmin.ts` |
| FleetKind | favorites \| blocked | `src/hooks/useLalamoveUapi.ts` |
| TilesProvider | mapbox \| google \| off | `src/hooks/useMapProviderPolicy.ts` |
| MarkerDensity | comfortable \| compact | `src/hooks/useMapSettings.ts` |
| MapProvider | mapbox-dark \| mapbox-sat \| osm \| esri-sat \| google-roadmap \| google-hybrid \| google-3d | `src/hooks/useMapSettings.ts` |
| WHATSAPP_PROVIDERS | 'zapp', 'evolution', 'off' | `src/hooks/useMessaging.ts` |
| SMS_PROVIDERS | 'none', 'zenvia', 'comtele', 'twilio' | `src/hooks/useMessaging.ts` |
| MESSAGING_ROLES | 'driver', 'operator', 'manager', 'admin', 'customer', 'guardian', | `src/hooks/useMessaging.ts` |
| LEDGER_STATUSES | 'queued', 'sent', 'delivered', 'read', 'failed', 'suppressed', 'expired', | `src/hooks/useMessaging.ts` |
| NotificationPermission | default \| granted \| denied | `src/hooks/usePushNotifications.ts` |
| TelemetrySeverityFilter | all \| slow \| very_slow \| error | `src/hooks/useQueryTelemetry.ts` |
| TelemetryTimeFilter | 1h \| 6h \| 24h \| 7d \| custom | `src/hooks/useQueryTelemetry.ts` |
| PAGE_SIZE_OPTIONS | 25, 50, 100 | `src/hooks/useRecentOrders.ts` |
| SLOWindow | 1h \| 24h \| 7d \| 30d | `src/hooks/useSLOMetrics.ts` |
| SLOStatus | healthy \| at_risk \| breached | `src/hooks/useSLOMetrics.ts` |
| AlertPriority | CRITICAL \| URGENT \| HIGH \| MEDIUM \| LOW | `src/hooks/useSoundSettings.ts` |
| ToneType | beep \| chime \| alert \| notification \| ping \| silent | `src/hooks/useSoundSettings.ts` |
| TestNotificationChannel | whatsapp \| email \| slack \| bitrix24 \| n8n | `src/hooks/useTestNotification.ts` |
| OrderOperation | edit \| cancel \| priorityFee \| changeDriver | `src/lib/lalamoveOrderEdit.ts` |
| CHANGE_DRIVER_REASONS | 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CHANGE', 'DRIVER_RUDE', 'DRIVER_ASKED_FOR_MORE_MONEY', | `src/lib/lalamoveReasons.ts` |
| CANCEL_ORDER_REASONS | 'USER_REQUESTED', 'INCORRECT_ORDER_DETAILS', 'WRONG_ADDRESS', 'MISTAKEN_ORDER', 'PRICE_TOO_HIGH', 'DELIVERY_ETA_TOO_LONG', 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CANCEL', 'DRIVER_ASKED_FOR_MORE_MONEY', 'NO_CAPACITY', 'OTHER', | `src/lib/lalamoveReasons.ts` |
| StageState | done \| current \| pending \| skipped \| aborted | `src/lib/lalamoveTimeline.ts` |
| OrderErrorField | senderPhone \| recipientPhone \| schedule \| address | `src/lib/orderErrors.ts` |
| UNSUPPORTED_OPERATORS | '=', '^', '$', '!', "'", '\|', '~' | `src/lib/orderSearch.ts` |
| PREVIEW_HOSTS_EXATOS | 'lovableproject.com', 'lovableproject-dev.com', 'beta.lovable.dev', | `src/lib/previewHosts.ts` |
| PREVIEW_HOSTS_SUFIXOS | '.lovableproject.com', '.lovableproject-dev.com', '.beta.lovable.dev', | `src/lib/previewHosts.ts` |
| PREVIEW_HOSTS_PREFIXOS | "id-preview--", "preview--" | `src/lib/previewHosts.ts` |
| RiskLevel | LOW \| MEDIUM \| HIGH \| CRITICAL | `src/lib/riskLevel.ts` |
| AppRole | admin \| manager \| operator \| viewer | `src/lib/roles.ts` |
| StatusLevel | operational \| attention \| critical \| info | `src/lib/statusPalette.ts` |
| SnapshotTone | live \| fresh \| stale | `src/lib/uapiSnapshot.ts` |
| UrgencyLevel | normal \| attention \| urgent \| critical | `src/lib/urgency.ts` |
| RiskLevel | LOW = 'LOW', MEDIUM = 'MEDIUM', HIGH = 'HIGH', CRITICAL = 'CRITICAL' | `src/types/driver.ts` |
| ProviderName | google \| mapbox | `src/types/geo.ts` |
| GeoFunction | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| validate \| isochrone \| optimization \| tilequery | `src/types/geo.ts` |
| GeoPrecision | exact \| high \| medium \| low \| unknown | `src/types/geo.ts` |
| GeoMode | searchbox \| geocoding | `src/types/geo.ts` |
| GeoProfile | driving-traffic \| driving \| walking \| cycling | `src/types/geo.ts` |
| SERVICE_TYPES | 'LALAGO', 'LALAPRO', 'LALAGOFOUR', 'CAR', 'CARFOURH', 'HATCHBACK', 'HATCHFOURH', 'UV_FIORINO', 'UV_4H', 'VAN', 'VANFOURH', 'TRUCK330', 'TRUCK3_5T', 'TRUCK_6H', | `src/types/lalamove.ts` |
| CITY_CODES | 'BR AJU', 'BR BEL', 'BR BHZ', 'BR BSB', 'BR CWB', 'BR FLN', 'BR FOR', 'BR GYN', 'BR MAO', 'BR POA', 'BR RAO', 'BR REC', 'BR RIO', 'BR SAO', 'BR SLZ', 'BR SSA', | `src/types/lalamove.ts` |
| ORDER_STATUSES | 'ASSIGNING_DRIVER', 'ON_GOING', 'PICKED_UP', 'DELIVERING', 'COMPLETED', 'CANCELED', 'REJECTED', 'EXPIRED', | `src/types/lalamove.ts` |
| ITEM_CATEGORIES | 'FOOD_PRODUCTS_OR_GROCERY', 'CONSTRUCTION_MATERIALS_OR_PARTS', 'RETAIL_AND_WHOLESALE_', 'FURNITURE_OR_HOME_APPLIANCES', 'FRAGILE_ITEMS', | `src/types/lalamove.ts` |
| HANDLING_INSTRUCTIONS | 'FRAGILE_OR_HANDLE_WITH_CARE', 'DO_NOT_STACK', 'KEEP_UPRIGHT', 'KEEP_DRY', 'NO_BENDING', | `src/types/lalamove.ts` |
| UAPI_POD_STATUS | 'PENDING', 'SIGNED', 'DELIVERED', 'FAILED', 'NOT_APPLICABLE' | `src/types/lalamove.ts` |
| ContractVersion | v1 \| v2 | `supabase/functions/_shared/contract.ts` |
| GeoPrecision | exact \| high \| medium \| low \| unknown | `supabase/functions/_shared/geo-precision.ts` |
| RiskLevel | LOW \| MEDIUM \| HIGH \| CRITICAL | `supabase/functions/_shared/risk.ts` |
| ContractName | lalamove-webhook \| evaluate-driver \| send-notification \| new-device-alert \| passkey-login \| route-analyzer \| check-external-api \| test-notification \| geo-gateway \| bitrix24-process-queue \| bitrix24-sync \| check-driver-alerts \| escalate-alerts \| external-companies \| external-db-bridge \| get-mapbox-token \| lalamove-gateway \| lalamove-token-refresh \| llm-wh \| mcp-query \| rotate-tokens \| simulate-driver-movement \| job-worker \| lalamove-api \| lalamove-uapi \| geo-admin \| login-guard | `supabase/functions/_shared/schemas.ts` |
| TEMPLATE_VARS | "pickup_contact_name", "delivery_contact_name", "driver_name", "driver_plate", "eta_min", "distance_m", "share_link", "order_ref", "pickup_address", "delivery_address", "static_map_url", | `supabase/functions/_shared/template.ts` |
| VehicleTypeEnum | MOTORCYCLE \| CAR \| VAN \| TRUCK | `supabase/functions/_shared/vehicleType.ts` |
| DeliveryStatus | sent \| delivered \| failed \| unknown | `supabase/functions/_shared/channels/sms.ts` |
| ErrorAction | fallback \| retry \| give_up \| alert | `supabase/functions/_shared/channels/zapp.ts` |
| PlanAction | send \| shadow \| suppress | `supabase/functions/_shared/messaging/dispatch.ts` |
| DriverMessageReason | sem_telefone \| opt_out \| sem_rota \| evento_desligado \| sem_template \| horario_silencio \| limite_motorista \| sem_canal_disponivel \| orcamento_estourado \| modo_sombra | `supabase/functions/_shared/messaging/dispatch.ts` |
| IncidentType | LATE_DELIVERY \| DAMAGE \| CUSTOMER_COMPLAINT \| OTHER | `supabase/functions/_shared/messaging/inbound-actions.ts` |
| InboundIntent | optout \| problem \| arrived \| collected \| on_the_way \| decline \| confirm | `supabase/functions/_shared/messaging/inbound.ts` |
| InboundMediaKind | proof \| damage \| other | `supabase/functions/_shared/messaging/inbound.ts` |
| OPTOUT_KEYWORDS | "sair", "parar", "descadastrar", "nao quero mais", | `supabase/functions/_shared/messaging/inbound.ts` |
| MessageRole | driver \| pickup_contact \| delivery_contact \| internal | `supabase/functions/_shared/messaging/router.ts` |
| MessageChannel | whatsapp \| sms \| email \| slack \| n8n | `supabase/functions/_shared/messaging/router.ts` |
| IMMEDIATE_FALLBACK_REASONS | "invalid_number", "instance_unavailable", "recipient_blocked", "channel_down", | `supabase/functions/_shared/messaging/router.ts` |
| RATE_LIMIT_EXEMPT_EVENTS | "DRIVER_ARRIVED_PICKUP", "DRIVER_ARRIVED_DELIVERY", | `supabase/functions/_shared/messaging/router.ts` |
| TOKEN_ADMIN_SCOPES | "tokens:write", "tokens:read" | `supabase/functions/geo-admin/rotation.ts` |
| ErrorOutcome | ok \| error \| skipped | `supabase/functions/geo-gateway/error-monitor.ts` |
| ProviderName | google \| mapbox | `supabase/functions/geo-gateway/providers/types.ts` |
| GeoFunction | tiles \| autocomplete \| geocode \| reverse \| route \| matrix \| static \| snap \| validate \| isochrone \| optimization \| tilequery | `supabase/functions/geo-gateway/providers/types.ts` |
| CHANGE_DRIVER_REASONS | 'DRIVER_UNRESPONSIVE', 'DRIVER_LATE', 'DRIVER_ASKED_CHANGE', 'DRIVER_RUDE', 'DRIVER_ASKED_FOR_MORE_MONEY', | `supabase/functions/lalamove-api/index.ts` |
| GatewayTarget | unified \| uapi | `supabase/functions/lalamove-gateway/route.ts` |
| SnapshotHealthReason | fresh \| stale \| empty | `supabase/functions/lalamove-token-refresh/snapshot-watchdog.ts` |
| CRITICAL_SNAPSHOT_RESOURCES | 'wallet_balance', 'wallet_flow_list', 'coupon_list_web', 'order_list_new', 'get_fleet', | `supabase/functions/lalamove-token-refresh/snapshot-watchdog.ts` |
| LoginGuardAction | check \| record \| clear | `supabase/functions/login-guard/index.ts` |
| FALLBACK_CHANNELS | "whatsapp", "email", "slack", "sms", "n8n" | `supabase/functions/send-notification/fallback-channels.ts` |
| RecipientRole | pickup_contact \| delivery_contact \| internal | `supabase/functions/send-notification/recipients.ts` |
| Canal | whatsapp \| email \| slack \| bitrix24 \| n8n | `supabase/functions/test-notification/resolveDestino.ts` |
| ErrorAction | fallback \| retry \| give_up \| alert | `supabase/functions/zapp-callback/payload.ts` |
| CALLBACK_EVENTS | "message.status", "message.inbound", "message.outbound_manual", | `supabase/functions/zapp-callback/payload.ts` |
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
  { channel: z.enum(["whatsapp", "email", "slack", "bitrix24", "n8n"]), alertType: z.string().min(1, "alertType é obrigatório"), recipients: z.array(z.string()).optional(), webhookUrl: z.string().url().optional(), }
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
- **simulateReplayPoint** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { seq: z.number(), lat: z.number(), lng: z.number(), speed_kmh: z.number().optional(), heading: z.number().optional(), elapsed_s: z.number().optional(), }
  ```
- **simulateReplayFixture** (`src/contracts/schemas.generated.ts`, z.object):
  ```ts
  { name: z.string().min(1, "fixture.name é obrigatório"), vehicle_type: z.string().optional(), total_distance_m: z.number().optional(), points: z.array(simulateReplayPoint).min( 1, "fixture.points não pode ser vazio", ), }
  ```
- **bitrix24SyncV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("get_auth_url"), domain: z.string().optional(), }), z.object({ action: z.literal("oauth_callback"), code: z.string().min(1, "code é obrigatório"), domain: z.string().optional(), }), z.object({ action: z.literal("refresh_token") }), // Espelha o z.object inline que já existia em index.ts:159-162. z.object({ action: z.literal("sync_order"), orderId: z.string().uuid("orderId deve ser um UUID"), dealId: z.union([z.string().min(1, "dealId é obrigatório"), z.number()]), }), z.object({ action: z.literal("get_connection_status") }), z.object({ action: z.literal("get_deals") }), z.object({ action: z.literal("disconnect") }), ]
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
  "action", [ // ── sessão (exigem role admin no handler, :500/:544) ── z.object({ action: z.literal("set-token"), access_token: z.string().min(1, "access_token é obrigatório"), refresh_token: z.string().min(1, "refresh_token é obrigatório"), // colunas: user_fid text, ep_role integer, city_id integer // (20260315165451_...sql:7-9); o handler usa `||` (:520-522) e CITY_ID é // string (:13), então "21001" e 123456 funcionam hoje. user_fid: z.union([z.string(), z.number()]).optional().nullable(), ep_role: z.coerce.number().int().optional(), city_id: z.coerce.number().int().optional(), }), z.object({ action: z.literal("token-status") }), z.object({ action: z.literal("status") }), z.object({ action: z.literal("refresh-token") }), // ── pedidos ── z.object({ action: z.literal("list-orders"), limi …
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
- **geoAdminV1** (`src/contracts/schemas.generated.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("rotate-mapbox-token"), note: z.string().trim().min(1).max(200).optional(), dry_run: z.boolean().optional(), }), z.object({ action: z.literal("revoke-mapbox-token"), token_id: z.string().regex(/^[0-9a-f]{24}$/i, "token_id deve ser um ObjectId de 24 hex"), }), ]
  ```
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
  { channel: z.enum(["whatsapp", "email", "slack", "bitrix24", "n8n"]), alertType: z.string().min(1, "alertType é obrigatório"), recipients: z.array(z.string()).optional(), webhookUrl: z.string().url().optional(), }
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
- **simulateReplayPoint** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { seq: z.number(), lat: z.number(), lng: z.number(), speed_kmh: z.number().optional(), heading: z.number().optional(), elapsed_s: z.number().optional(), }
  ```
- **simulateReplayFixture** (`supabase/functions/_shared/schemas.ts`, z.object):
  ```ts
  { name: z.string().min(1, "fixture.name é obrigatório"), vehicle_type: z.string().optional(), total_distance_m: z.number().optional(), points: z.array(simulateReplayPoint).min( 1, "fixture.points não pode ser vazio", ), }
  ```
- **bitrix24SyncV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("get_auth_url"), domain: z.string().optional(), }), z.object({ action: z.literal("oauth_callback"), code: z.string().min(1, "code é obrigatório"), domain: z.string().optional(), }), z.object({ action: z.literal("refresh_token") }), // Espelha o z.object inline que já existia em index.ts:159-162. z.object({ action: z.literal("sync_order"), orderId: z.string().uuid("orderId deve ser um UUID"), dealId: z.union([z.string().min(1, "dealId é obrigatório"), z.number()]), }), z.object({ action: z.literal("get_connection_status") }), z.object({ action: z.literal("get_deals") }), z.object({ action: z.literal("disconnect") }), ]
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
  "action", [ // ── sessão (exigem role admin no handler, :500/:544) ── z.object({ action: z.literal("set-token"), access_token: z.string().min(1, "access_token é obrigatório"), refresh_token: z.string().min(1, "refresh_token é obrigatório"), // colunas: user_fid text, ep_role integer, city_id integer // (20260315165451_...sql:7-9); o handler usa `||` (:520-522) e CITY_ID é // string (:13), então "21001" e 123456 funcionam hoje. user_fid: z.union([z.string(), z.number()]).optional().nullable(), ep_role: z.coerce.number().int().optional(), city_id: z.coerce.number().int().optional(), }), z.object({ action: z.literal("token-status") }), z.object({ action: z.literal("status") }), z.object({ action: z.literal("refresh-token") }), // ── pedidos ── z.object({ action: z.literal("list-orders"), limi …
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
- **geoAdminV1** (`supabase/functions/_shared/schemas.ts`, z.discriminatedUnion):
  ```ts
  "action", [ z.object({ action: z.literal("rotate-mapbox-token"), note: z.string().trim().min(1).max(200).optional(), dry_run: z.boolean().optional(), }), z.object({ action: z.literal("revoke-mapbox-token"), token_id: z.string().regex(/^[0-9a-f]{24}$/i, "token_id deve ser um ObjectId de 24 hex"), }), ]
  ```

### F.2 react-hook-form (register/rules)

_nenhum item encontrado_

### F.3 Restrições em inputs HTML (required/min/max/pattern)

| Campo | Restrições | Arquivo |
|---|---|---|
| `af-minimo` | min, type=number, min=0, min | `src/components/drivers/AdvancedFilters.tsx` |
| `af-maximo` | max, type=number, min=0, max | `src/components/drivers/AdvancedFilters.tsx` |
| `edit-phone` | disabled, readOnly | `src/pages/ContactsPage.tsx` |
| `email` | type=email | `src/pages/ForgotPasswordPage.tsx` |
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
| `driver_stats_cache` | `SELECT d.id as driver_id, d.name, d.lalamove_id, d.lalamove_id AS lalamove_driver_id, d.phone, d.vehicle_plate, d.vehicle_type, d.status, d.risk_score, d.risk_level, (d.status = 'WHITELIST') AS is_whitelist, (d.status = 'BLACKLIST') AS is_blacklist, COUNT(DISTINCT lo.id) as total_deliveries, COUNT(D …` |
| `delivery_hourly_stats_cache` | `SELECT DATE_TRUNC('hour', lo.created_at) as hour, COUNT(*) as total_orders, COUNT(*) FILTER (WHERE lo.status = 'COMPLETED') as delivered_count, COUNT(*) FILTER (WHERE lo.status = 'CANCELLED') as cancelled_count, COUNT(*) FILTER (WHERE lo.status = 'REJECTED') as failed_count, COALESCE(AVG(lo.delay_mi …` |
| `risk_level_distribution_cache` | `SELECT risk_level, COUNT(*) as driver_count, ROUND(COUNT(*)::NUMERIC / SUM(COUNT(*)) OVER () * 100, 2) as percentage, COALESCE(AVG(risk_score), 0) as avg_risk_score, MIN(risk_score) as min_risk_score, MAX(risk_score) as max_risk_score, NOW() as cached_at FROM drivers WHERE status != 'BLOCKED' GROUP …` |
| `cache_status` | `SELECT v.view_name, CASE WHEN lr.refresh_completed_at IS NULL THEN public.cache_view_count(v.view_name) ELSE lr.row_count END AS row_count, lr.refresh_completed_at AS last_refresh, lr.refresh_duration_ms, (lr.refresh_completed_at IS NULL OR lr.refresh_completed_at < now() - interval '1 hour') AS is_ …` |
| `orders_operator_view` | `SELECT id, lalamove_id, status, pickup_address, delivery_address, CASE WHEN (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)) THEN customer_phone ELSE '***RESTRITO***'::text END AS customer_phone, customer_name, vehicle_type, total_cost, currency, scheduled_at, e …` |
| `drivers_safe_view` | `SELECT id, name, vehicle_type, status, rating, risk_score, risk_level, total_deliveries, completed_deliveries, failed_deliveries, cancelled_deliveries, success_rate, failure_rate, avg_delay_minutes, lalamove_id, vehicle_plate, photo_url, blacklisted, blacklist_reason, whitelisted, notes, last_active …` |
| `orders_safe_view` | `SELECT id, lalamove_id, status, vehicle_type, customer_name, CASE WHEN (has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role)) THEN customer_phone ELSE '***RESTRITO***'::text END AS customer_phone, pickup_address, delivery_address, total_cost, currency, scheduled_at, e …` |
| `geo_usage_month` | `SELECT provider, function, sku, SUM(count) AS count, SUM(est_cost_usd) AS est_cost_usd FROM public.geo_usage WHERE day >= date_trunc('month', CURRENT_DATE)::date GROUP BY provider, function, sku` |
| `vw_cadastros_externos` | `SELECT e.id, e.nome AS name, e.nome_fantasia AS trading_name, e.razao_social, e.cnpj, e.website, e.ramo_atividade, e.status, array_remove(ARRAY[ CASE WHEN e.is_customer THEN 'customer' END, CASE WHEN e.is_supplier THEN 'supplier' END, CASE WHEN e.is_carrier THEN 'carrier' END ], NULL) AS papeis, c.n …` |
| `vw_colaboradores` | `SELECT c.id, c.nome, c.nome_social, COALESCE(c.nome_social, c.nome) AS nome_exibicao, c.email, c.telefone, c.celular, c.cargo, c.departamento, c.cbo, c.data_admissao, c.data_demissao, c.status, c.foto_url, c.sincronizado_em FROM public.ext_colaboradores c` |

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
  // Reaproveita telefone já validado (E.164) mascarado para o input BR. const localDigits = contact.phone_e164.replace(/^\+55/, ''); const maskedPhone = maskBrazilianPhone(localDigits); if (which === 'sender') { setForm(prev => ({ ...prev, senderName: contact.name, senderPhone: maskedPhone, ...(contact.address ? { pickupAddress: contact.address } : {}), })); } else { setForm(prev => ({ ...prev, recipientName: contact.name, recipientPhone: maskedPhone, ...(contact.address ? { deliveryAddress: cont …
  ```
- **modoValido(valor: unknown)** — `src/hooks/themeSettings.ts`
  ```
  return typeof valor === 'string' && (THEME_MODES as string[]).includes(valor) ? (valor as ThemeMode) : null;
  ```
- **applyAccessibility(settings: AccessibilitySettings)** — `src/hooks/useAccessibilitySettings.ts`
  ```
  if (typeof document === 'undefined') return; const root = document.documentElement; if (settings.reducedMotion === 'auto') delete root.dataset.reducedMotion; else root.dataset.reducedMotion = settings.reducedMotion; root.dataset.highContrast = settings.highContrast ? 'true' : 'false'; root.dataset.largerText = settings.largerText ? 'true' : 'false'; root.dataset.focusIndicators = settings.focusIndicators ? 'true' : 'false';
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
- **canAccess(module: string, action: string)** — `src/hooks/usePermissions.ts`
  ```
  if (!userPermissions) return false; return userPermissions.some(p => p.module === module && p.action === action);
  ```
- **generatePredictions(data: AnalysisData)** — `src/hooks/usePredictiveAnalysis.ts`
  ```
  const alerts: PredictiveAlert[] = []; if (data.driversAtRisk > 3) { alerts.push({ id: "pred-driver-risk", type: "driver_risk", title: "Alto Risco de Problemas com Motoristas", description: `${data.driversAtRisk} motoristas estão em categorias de risco elevado.`, probability: Math.min(65 + data.driversAtRisk * 5, 95), impact: data.driversAtRisk > 10 ? "critical" : "high", timeframe: "Próximas 24h", recommendation: "Revise os motoristas de alto risco e considere suspensões preventivas.", affectedE …
  ```
- **calcularJanela(timeFilter: TelemetryTimeFilter, customDateFrom?: Date, customDateTo?: Date,)** — `src/hooks/useQueryTelemetry.ts`
  ```
  from: string; to: string
  ```
- **shouldDisableAppServiceWorker()** — `src/hooks/useServiceWorker.ts`
  ```
  if (!('serviceWorker' in navigator)) return true; if (!import.meta.env.PROD) return true; const { hostname, search } = window.location; const isEmbeddedPreview = window.self !== window.top; // Etapa 105: a lista de hosts de preview vive em `src/lib/previewHosts.ts` e é a // mesma injetada no `sw.js` no build — antes eram duas cópias que divergiam. return ( search.includes('__lovable_[REDACTED]sw=off') || isEmbeddedPreview || isPreviewHost(hostname) );
  ```
- **generateChallenge()** — `src/hooks/useWebAuthn.ts`
  ```
  const array = new Uint8Array(32); crypto.getRandomValues(array); return bufferToBase64URL(array.buffer);
  ```
- **valorDe(r: OrderRow)** — `src/hooks/advancedReports/resumos.ts`
  ```
  (typeof r.total_cost === 'number' && r.total_cost > 0 ? r.total_cost : null);
  ```
- **round(n: number, d = 0)** — `src/hooks/advancedReports/tipos.ts`
  ```
  const f = 10 ** d; return Math.round(n * f) / f;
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
- **validateSpecialRequest(code: string, serviceType: LalamoveServiceType, city?: LalamoveCityCode,)** — `src/lib/lalamoveCatalog.ts`
  ```
  if (!SPECIAL_REQUESTS_BY_SERVICE[serviceType].includes(code)) { return `"${code}" não é aceito pelo serviço ${serviceType}.`; } const cities = SPECIAL_REQUEST_CITY_RESTRICTIONS[code]; if (city && cities && !cities.includes(city)) { return `"${code}" está disponível apenas em ${cities.join(', ')}.`; } return null;
  ```
- **filterValidSpecialRequests(specialRequests: readonly string[], serviceType: LalamoveServiceType, city: LalamoveCityCode,)** — `src/lib/lalamoveCatalog.ts`
  ```
  return specialRequests.filter(code => validateSpecialRequest(code, serviceType, city) === null);
  ```
- **validateItemWeight(serviceType: LalamoveServiceType, weight: string)** — `src/lib/lalamoveCatalog.ts`
  ```
  const ranges = ITEM_WEIGHT_RANGES[serviceType]; if (!ranges) return `O serviço ${serviceType} ignora a especificação de item.`; return ranges.includes(weight) ? null : `Peso "${weight}" inválido para ${serviceType}. Use: ${ranges.join(', ')}.`;
  ```
- **shouldApplyStatusTransition(current: string, incoming: string)** — `src/lib/lalamoveGuards.ts`
  ```
  if (current === incoming) return false; if (isTerminalStatus(current)) return false; const currentRank = ORDER_STATUS_RANK[current as LalamoveOrderStatus]; const incomingRank = ORDER_STATUS_RANK[incoming as LalamoveOrderStatus]; if (currentRank === undefined || incomingRank === undefined) return true; return incomingRank > currentRank;
  ```
- **validatePriorityFee(raw: string, currentFee = 0)** — `src/lib/lalamoveOrderEdit.ts`
  ```
  const normalized = raw.replace(',', '.').trim(); const amount = Number.parseFloat(normalized); if (!normalized || !Number.isFinite(amount)) { return { valid: false, amount: null, error: 'Informe um valor numérico para o bônus.' }; } if (amount <= 0) { return { valid: false, amount: null, error: 'O bônus deve ser maior que zero.' }; } if (amount <= currentFee) { return { valid: false, amount: null, error: `O bônus só pode ser aumentado. Valor atual: ${formatCurrency(currentFee)}.`, }; } if (amoun …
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
- **validateLoginForm()** — `src/pages/AuthPage.tsx`
  ```
  const result = loginSchema.safeParse({ email, password }); if (!result.success) { const porCampo: FieldErrors = {}; for (const issue of result.error.issues) { const campo = issue.path[0]; if (campo === 'email' || campo === 'password') porCampo[campo] ??= issue.message; } setFieldErrors(porCampo); return false; } setFieldErrors({}); return true;
  ```
- **validatePassword()** — `src/pages/ResetPasswordPage.tsx`
  ```
  const result = passwordSchema.safeParse(password); if (!result.success) { setErrors(result.error.issues.map(e => e.message)); return false; } if (password !== confirmPassword) { setErrors(['As senhas não coincidem']); return false; } setErrors([]); return true;
  ```
- **calculateSecurityScore()** — `src/pages/SecurityDashboardPage.tsx`
  ```
  const checks = { mfaEnabled: isMFAEnabled ? 20 : 0, hasPasskeys: hasPasskeys ? 15 : 0, hasRole: (userRoles?.length || 0) > 0 ? 15 : 0, noBlockedActivity: rateLimitStats.blockedRequests === 0 ? 20 : 10, recentLoginSuccess: authStats.successful > authStats.failed ? 15 : 5, // Monitoring counts only when auth events are actually being recorded. activeMonitoring: authStats.total > 0 ? 15 : 0, }; return Object.values(checks).reduce((a, b) => a + b, 0);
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
- **iguaisSeguro(a: string, b: string)** — `supabase/functions/_shared/bitrix24-oauth-state.ts`
  ```
  const ba = new TextEncoder().encode(a); const bb = new TextEncoder().encode(b); if (ba.length !== bb.length) return false; let diff = 0; for (let i = 0; i < ba.length; i++) diff |= ba[i] ^ bb[i]; return diff === 0;
  ```
- **shouldSendNextStop(supabase: MessagingClient, orderId: string,)** — `supabase/functions/_shared/messaging/auto-notices.ts`
  ```
  const { count: total } = await supabase .from("lalamove_stops") .select("id", { count: "exact", head: true }) .eq("order_id", orderId); if ((total ?? 0) < MULTI_STOP_MIN) return false; const { count: open } = await supabase .from("lalamove_stops") .select("id", { count: "exact", head: true }) .eq("order_id", orderId) .is("completed_at", null); return (open ?? 0) > 0;
  ```
- **canTrack(ctx: InboundContext)** — `supabase/functions/_shared/messaging/inbound-actions.ts`
  ```
  return Boolean(ctx.driverId) && ctx.hasDriverPosition;
  ```
- **shouldFallback(sentAt: Date | null, now: Date, fallbackAfterMin: number,)** — `supabase/functions/_shared/messaging/router.ts`
  ```
  if (!sentAt) return false; if (fallbackAfterMin <= 0) return false; return now.getTime() - sentAt.getTime() >= fallbackAfterMin * 60_000;
  ```
- **applyQuietHours(role: MessageRole, at: Date, hasActiveOrder: boolean, quiet: QuietHours = DEFAULT_QUIET_HOURS,)** — `supabase/functions/_shared/messaging/router.ts`
  ```
  if (role === "driver" && hasActiveOrder) { return { suppressed: false, releaseAt: null }; } if (!isInQuietHours(at, quiet)) return { suppressed: false, releaseAt: null }; const hour = localHour(at, quiet.timezoneOffsetMinutes); // Quantas horas faltam para `endHour`. const hoursUntilOpen = quiet.endHour > hour ? quiet.endHour - hour : 24 - hour + quiet.endHour; const releaseAt = new Date( at.getTime() + hoursUntilOpen * 3_600_000 - (at.getTime() % 3_600_000), ); return { suppressed: true, releas …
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
- **validate(req: ValidateReq)** — `supabase/functions/geo-gateway/providers/google.ts`
  ```
  const body = { address: { addressLines: [req.address], regionCode: req.region ?? "BR", languageCode: req.language ?? "pt-BR", }, }; const json = await this.call<{ result?: { verdict?: { addressComplete?: boolean; validationGranularity?: string; hasUnconfirmedComponents?: boolean; missingComponentTypes?: string[]; }; address?: { formattedAddress?: string }; geocode?: { location?: { latitude: number; longitude: number } }; }; }>("POST", ADDRESS_VALIDATION_BASE + `?key=${encodeURIComponent(this.key …
  ```
- **generateSignature(secret: string, method: string, path: string, timestamp: string | number, body: string,)** — `supabase/functions/lalamove-api/signature.ts`
  ```
  return hmacSha256Hex(secret, canonicalSignatureString(method, path, timestamp, body));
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
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(body)); return new TextDecoder().decode(encode(new Uint8Array(hash)));
  ```
- **validateHmacSignature(body: string, signature: string | null, secret: string)** — `supabase/functions/lalamove-webhook/security.ts`
  ```
  valid: boolean; reason?: string
  ```
- **validateLalamoveV3Signature(payload: { timestamp?: unknown; signature?: unknown; data?: unknown }, paths: string[], secret: string,)** — `supabase/functions/lalamove-webhook/security.ts`
  ```
  valid: boolean; reason?: string
  ```
- **shouldAttachStaticMap(type: string)** — `supabase/functions/send-notification/static-map.ts`
  ```
  return MEDIA_ALERT_TYPES.has(type);
  ```
- **applyMetadata(client: LedgerClient, row: InboundRow, effect: Extract<InboundEffect, { kind: "order_metadata" }>, now: string,)** — `supabase/functions/zapp-callback/inbound-exec.ts`
  ```
  ok: boolean; reason?: string
  ```
- **applyEffect(client: LedgerClient, row: InboundRow, effect: InboundEffect, now: string,)** — `supabase/functions/zapp-callback/inbound-exec.ts`
  ```
  applied?: string; skipped?: { reason: string; effect: string }; failed?: { reason: string; effect: string }
  ```
- **applyInboundEffects(client: LedgerClient, write: LedgerWrite, replied: Record<string, unknown> | null, ids: ReplyIds, inserted: ApplyResult,)** — `supabase/functions/zapp-callback/ledger.ts`
  ```
  const inbound = write.inbound!; const event = typeof replied?.event === "string" ? replied.event : null; try { const reply = classifyReply(event, inbound.text ?? "", choicesFromMetadata(replied?.metadata)); const position = inbound.location ?? await lookupPosition(client, ids.driverId); const plan = planInboundAction(reply, { orderId: ids.orderId, driverId: ids.driverId, hasDriverPosition: !!position, stopId: ids.stopId, mediaUrl: inbound.mediaUrl, }); const executed = await executeInboundPlan(c …
  ```
- **applyCallback(options: ApplyOptions)** — `supabase/functions/zapp-callback/ledger.ts`
  ```
  const { client, write } = options; if (write.ignore) return { outcome: "ignored", reason: write.ignoreReason }; const existing = await findMessage(client, write); if (write.kind === "status") { if (!existing) { // Etapa 16: status sem linha conhecida = envio feito por outro caminho // (operator mandou pelo Zapp, ou a linha ainda nao foi criada). Grava a // referencia minima para nao perder o rastro de entrega. return { outcome: "not_found", reason: "mensagem_desconhecida" }; } const current = ty …
  ```
- **computeSignature(timestamp: number, rawBody: string, secret: string,)** — `supabase/functions/zapp-callback/security.ts`
  ```
  const encoder = new TextEncoder(); const key = await crypto.subtle.importKey( "raw", encoder.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"], ); const buf = await crypto.subtle.sign("HMAC", key, encoder.encode(timestamp + "." + rawBody)); return new TextDecoder().decode(encode(new Uint8Array(buf))).toLowerCase();
  ```

### G.4 Percentuais e multiplicadores no código

| Trecho | Arquivo |
|---|---|
| `transition={{ delay: index * 0.05 }}` | `src/components/auth/PasskeySettings.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/components/dashboard/AlertsPanel.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/components/dashboard/ApprovalQueue.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/components/dashboard/DashboardHeroSection.tsx` |
| `const arrowLength = Math.min(speed * 0.8, 60);` | `src/components/map/markerFactories.ts` |
| `// no DOM de todo motorista mesmo sem ninguem se mover (a LERP de 5% se aproxima do alvo` | `src/components/map/hooks/useMapMarkers.ts` |
| `// 40 % dos endereços BR medidos (etapa 36) caem em `interpolated`; sem isto o operador` | `src/components/orders/AddressAutocomplete.tsx` |
| `const angle = ((index / actions.length) * Math.PI * 0.75) + Math.PI * 0.625;` | `src/components/ui/fab-variants.tsx` |
| `delay: index * 0.1,` | `src/components/ui/motion.tsx` |
| `const resistance = Math.min(diff * 0.5, threshold * 1.5);` | `src/components/ui/pull-to-refresh.tsx` |
| `transition={{ delay: index * 0.05, duration: 0.2 }}` | `src/components/ui/sparkline.tsx` |
| `transition={{ duration: 0.4, delay: index * 0.05, ease: [0.25, 0.46, 0.45, 0.94] }}` | `src/components/ui/timeline-item.tsx` |
| `// merge do passo 4 das notas de integração, 100% desse tráfego vira 422.` | `src/contracts/schemas.generated.ts` |
| `const randomDelay = Math.random() * 0.3;` | `src/hooks/useAchievementsSystem.tsx` |
| `// em vez do 100% fabricado que escondia atraso. O banco devolve `measured = 0`.` | `src/hooks/useSLAMetrics.ts` |
| `* (Antes era p95/alvo, que marcava 100% consumido quando o p95 apenas` | `src/hooks/useSLOMetrics.ts` |
| `* - Disponibilidade: 99.9% (razão de requisições bem-sucedidas)` | `src/hooks/useSLOMetrics.ts` |
| `* - Taxa de falhas: 1% (proporção de requisições com erro)` | `src/hooks/useSLOMetrics.ts` |
| `* O alvo e "p95 <= latencyP95Ms", entao a violacao tolerada e 5% das` | `src/hooks/useSLOMetrics.ts` |
| `* requisicoes acima do alvo. Consumido = quanto desses 5% ja foi gasto.` | `src/hooks/useSLOMetrics.ts` |
| `// Dentro de 0,1% do alvo ainda é "em risco"` | `src/hooks/useSLOMetrics.ts` |
| `const availBudget = 100 - SLO_TARGETS.availability; // ex.: 0.1%` | `src/hooks/useSLOMetrics.ts` |
| `// Zona de escopo (fe80::1%eth0) nao e aceita pelo tipo INET do Postgres.` | `src/lib/ipValidation.ts` |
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
| `transition={{ delay: idx * 0.1 }}` | `src/pages/heatmap/HeatmapStatsPanel.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/pages/incidents/IncidentDesktopTable.tsx` |
| `transition={{ delay: index * 0.03 }}` | `src/pages/incidents/IncidentMobileList.tsx` |
| `80% avisa, 100% bloqueia o envio (exceto cancelamento).` | `src/pages/messagingSettings/ProvidersTab.tsx` |
| `transition={{ delay: index * 0.05 }}` | `src/pages/orders/OrderCard.tsx` |
| `transition={{ delay: index * 0.1 }}` | `src/pages/roles/RoleHierarchyCard.tsx` |
| `* Bitrix24 manda query string na URL). Os headers ficam 100% a cargo do` | `supabase/functions/_shared/http.ts` |
| `// merge do passo 4 das notas de integração, 100% desse tráfego vira 422.` | `supabase/functions/_shared/schemas.ts` |
| `// Etapa 36: `contact_name`/`contact_phone` de `lalamove_stops` eram 100% NULL` | `supabase/functions/lalamove-api/coordinates.ts` |
| `// ficavam NULL em 100% dos pedidos e o /map não desenhava coleta nem entrega.` | `supabase/functions/lalamove-api/coordinates.ts` |
| `// nunca eram escritos (100% NULL em produção) — ficavam como coluna morta e o ponto` | `supabase/functions/lalamove-api/coordinates.ts` |
| `// corpo transformaria 100% desse tráfego em 422 — incluindo o cartão de` | `supabase/functions/lalamove-api/index.ts` |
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
| `SAFE_REMOVAL_THRESHOLD` | `1` | `src/components/admin/telemetry/ContractVersionUsagePanel.tsx` |
| `DEFAULT_ZOOM` | `12` | `src/components/map/LiveMap.tsx` |
| `PING_ALERTA_S` | `120` | `src/components/map/MapHUD.tsx` |
| `DRIVER_ANIM_MS` | `10` | `src/components/map/googleLayers.ts` |
| `TRAIL_MAX_POINTS` | `60` | `src/components/map/googleLayers.ts` |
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
| `HEATMAP_LAYER` | `'deliveries-heat'` | `src/components/reports/GeoHeatmap.tsx` |
| `CLUSTER_SOURCE` | `'deliveries-clustered'` | `src/components/reports/GeoHeatmap.tsx` |
| `CLUSTER_LAYER` | `'deliveries-clusters'` | `src/components/reports/GeoHeatmap.tsx` |
| `CLUSTER_COUNT_LAYER` | `'deliveries-cluster-count'` | `src/components/reports/GeoHeatmap.tsx` |
| `POINT_LAYER` | `'deliveries-point'` | `src/components/reports/GeoHeatmap.tsx` |
| `MAX_RECENT_PAGES` | `5` | `src/components/ui/breadcrumb-config.ts` |
| `JANELA_HORAS` | `24` | `src/hooks/rateLimitChart.ts` |
| `FUSO` | `'America/Sao_Paulo'` | `src/hooks/rateLimitChart.ts` |
| `MOBILE_BREAKPOINT` | `768` | `src/hooks/use-mobile.tsx` |
| `ALREADY_DECIDED` | `'ALREADY_DECIDED'` | `src/hooks/useApprovalActions.ts` |
| `MAX_RECENT_SEARCHES` | `5` | `src/hooks/useCommandPaletteSearch.ts` |
| `TREND_RISE_THRESHOLD` | `0.5` | `src/hooks/useContractVersionUsage.ts` |
| `SUSTAINED_MIN_DAYS` | `3` | `src/hooks/useContractVersionUsage.ts` |
| `SERIE_DIAS` | `14` | `src/hooks/useDashboardStats.ts` |
| `PAGE_SIZE` | `1000` | `src/hooks/useDeliveryMetrics.ts` |
| `PAGE_SIZE` | `1000` | `src/hooks/useDeliveryMetrics.ts` |
| `INCIDENT_SCAN_LIMIT` | `5000` | `src/hooks/useDrivers.ts` |
| `SESSION_TTL_MS` | `170` | `src/hooks/useGeoSearch.ts` |
| `DEFAULT_BIAS_RADIUS_M` | `50` | `src/hooks/useGeoSearch.ts` |
| `INCIDENTS_PAGE_SIZE` | `1000` | `src/hooks/useIncidents.ts` |
| `HOURS_LOOKBACK` | `24` | `src/hooks/useLalamoveQuota.ts` |
| `SAMPLE_LIMIT` | `2000` | `src/hooks/useLalamoveQuota.ts` |
| `PAGE_SIZE` | `20` | `src/hooks/useLalamoveUapi.ts` |
| `FLEET_PAGE_SIZE` | `50` | `src/hooks/useLalamoveUapi.ts` |
| `PASSO_PADRAO` | `30` | `src/hooks/useListaProgressiva.ts` |
| `STATIC_IMAGE_TTL_MS` | `7` | `src/hooks/useMapbox.ts` |
| `HISTORY_LIMIT` | `200` | `src/hooks/useNotificationHistory.ts` |
| `PENDING_PAGE_SIZE` | `20` | `src/hooks/usePendingApprovals.ts` |
| `RISK_PAGE_SIZE` | `1000` | `src/hooks/usePendingApprovals.ts` |
| `RATE_LIMIT_PAGE_SIZE` | `100` | `src/hooks/useRateLimiting.ts` |
| `RATE_LIMIT_CHART_HOURS` | `24` | `src/hooks/useRateLimiting.ts` |
| `RATE_LIMIT_CHART_MAX_ROWS` | `5000` | `src/hooks/useRateLimiting.ts` |
| `PAGE_SIZE` | `20` | `src/hooks/useRecentOrders.ts` |
| `EXPORT_PAGE_SIZE` | `1000` | `src/hooks/useRecentOrders.ts` |
| `PRECISION` | `3` | `src/hooks/useRegionResolver.ts` |
| `MAX_PER_RUN` | `60` | `src/hooks/useRegionResolver.ts` |
| `CONCURRENCY` | `5` | `src/hooks/useRegionResolver.ts` |
| `BACKEND_CHUNK` | `100` | `src/hooks/useRegionResolver.ts` |
| `STALE_TIME_MS` | `30` | `src/hooks/useSidebarCounts.ts` |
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
| `LOCALE` | `'pt-BR'` | `src/lib/format.ts` |
| `TIME_ZONE` | `'America/Sao_Paulo'` | `src/lib/format.ts` |
| `FALLBACK_CURRENCY` | `'BRL'` | `src/lib/format.ts` |
| `EMPTY_ERROR` | `'Informe o IP'` | `src/lib/ipValidation.ts` |
| `CHANGE_DRIVER_MIN_WAIT_MINUTES` | `15` | `src/lib/lalamoveOrderEdit.ts` |
| `MAX_PRIORITY_FEE_BRL` | `500` | `src/lib/lalamoveOrderEdit.ts` |
| `UAPI_TIME_ZONE` | `'America/Sao_Paulo'` | `src/lib/lalamoveUapiPayload.ts` |
| `RETRY_FLAG` | `'lazy-retry-flag'` | `src/lib/lazyWithRetry.ts` |
| `OPERATION_TIME_ZONE` | `'America/Sao_Paulo'` | `src/lib/localDay.ts` |
| `BITRIX24_CONNECTED` | `"bitrix24_connected"` | `src/lib/postMessage.ts` |
| `BITRIX24_ERROR` | `"bitrix24_error"` | `src/lib/postMessage.ts` |
| `RISK_MEDIUM_FROM` | `2.5` | `src/lib/riskLevel.ts` |
| `RISK_HIGH_FROM` | `5` | `src/lib/riskLevel.ts` |
| `RISK_CRITICAL_FROM` | `7.5` | `src/lib/riskLevel.ts` |
| `UAPI_SESSION_MISSING_MESSAGE` | `'Sessão UAPI não configurada.'` | `src/lib/uapiErrors.ts` |
| `SNAPSHOT_STALE_MINUTES` | `60` | `src/lib/uapiSnapshot.ts` |
| `PAGE_SIZE` | `25` | `src/pages/ExternalDataPage.tsx` |
| `SIMULATION_ENVIRONMENT_DISABLED` | `'SIMULATION_DISABLED'` | `src/pages/LiveMapPage.tsx` |
| `OPTIMIZATION_THRESHOLD_PCT` | `5` | `src/pages/map-tools/OptimizationTab.tsx` |
| `FALLBACK_NONE` | `'none'` | `src/pages/mapsSettings/constantes.ts` |
| `DEDUP_WINDOW_MS` | `30` | `src/services/errorMonitoring.ts` |
| `INCIDENT_SCAN_LIMIT` | `5000` | `src/services/reportData.ts` |
| `ALERT_RULE_CHANNEL` | `"in_app"` | `supabase/functions/_shared/alert-rule.ts` |
| `STATE_TTL_MS` | `15` | `supabase/functions/_shared/bitrix24-oauth-state.ts` |
| `DEFAULT_VERSION` | `"v1"` | `supabase/functions/_shared/contract.ts` |
| `RECOMMENDED_VERSION` | `"v2"` | `supabase/functions/_shared/contract.ts` |
| `MAX_TRACKING_AGE_MIN` | `15` | `supabase/functions/_shared/guardian-freshness.ts` |
| `POD_ALERT_LOOKBACK_HOURS` | `24` | `supabase/functions/_shared/guardian-freshness.ts` |
| `DEFAULT_TIMEOUT_MS` | `10` | `supabase/functions/_shared/http.ts` |
| `TIMEOUT_CURTO_MS` | `10` | `supabase/functions/_shared/httpTimeout.ts` |
| `TIMEOUT_MEDIO_MS` | `25` | `supabase/functions/_shared/httpTimeout.ts` |
| `TIMEOUT_LONGO_MS` | `60` | `supabase/functions/_shared/httpTimeout.ts` |
| `TIMEOUT_LOTE_MS` | `120` | `supabase/functions/_shared/httpTimeout.ts` |
| `RISK_MEDIUM_FROM` | `2.5` | `supabase/functions/_shared/risk.ts` |
| `RISK_HIGH_FROM` | `5` | `supabase/functions/_shared/risk.ts` |
| `RISK_CRITICAL_FROM` | `7.5` | `supabase/functions/_shared/risk.ts` |
| `DEFAULT_TIMEOUT_MS` | `10` | `supabase/functions/_shared/channels/sms.ts` |
| `DEFAULT_TIMEOUT_MS` | `15` | `supabase/functions/_shared/channels/zapp.ts` |
| `DEFAULT_TTL_MINUTES` | `30` | `supabase/functions/_shared/channels/zapp.ts` |
| `MULTI_STOP_MIN` | `3` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `SCHEDULED_REMINDER_WINDOW_MIN` | `30` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `CONFIRMATION_DUE_MIN` | `2` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `CONFIRMATION_LOOKBACK_HOURS` | `6` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `CONFIRMATION_TIMEOUT_DEFAULT_MIN` | `5` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `ESCALATION_LOOKBACK_HOURS` | `6` | `supabase/functions/_shared/messaging/auto-notices.ts` |
| `RATE_WINDOW_MS` | `10` | `supabase/functions/_shared/messaging/notify-driver.ts` |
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
| `ADDRESS_VALIDATION_BASE` | `"https://addressvalidation.googleapis.com/v1:validateAddress"` | `supabase/functions/geo-gateway/providers/google.ts` |
| `BASE` | `"https://api.mapbox.com"` | `supabase/functions/geo-gateway/providers/mapbox.ts` |
| `ETA_TRAFFIC_THRESHOLD_MIN` | `15` | `supabase/functions/job-worker/index.ts` |
| `ETA_MIN_INTERVAL_MS` | `60` | `supabase/functions/job-worker/index.ts` |
| `ETA_MIN_MOVED_M` | `300` | `supabase/functions/job-worker/index.ts` |
| `GEO_POSITION_MAX_AGE_MIN` | `120` | `supabase/functions/job-worker/index.ts` |
| `LALAMOVE_MARKET` | `'BR'` | `supabase/functions/lalamove-api/index.ts` |
| `TIMEOUT_MS` | `25` | `supabase/functions/lalamove-api/index.ts` |
| `DEADLINE_MS` | `45` | `supabase/functions/lalamove-api/index.ts` |
| `BULK_DEADLINE_MS` | `240` | `supabase/functions/lalamove-api/index.ts` |
| `TIMEOUT_MS` | `25` | `supabase/functions/lalamove-gateway/index.ts` |
| `REFRESH_AFTER_HOURS` | `20` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `EXPIRY_HOURS` | `24` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `CLAIM_WINDOW_SECONDS` | `1` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `ALERT_DEDUP_WINDOW_SECONDS` | `86` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `TIMEOUT_MS` | `25` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `SNAPSHOT_STALE_MINUTES` | `120` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `HCOUNTRY` | `'20000'` | `supabase/functions/lalamove-token-refresh/uapi-direct.ts` |
| `HLANG` | `'pt_BR'` | `supabase/functions/lalamove-token-refresh/uapi-direct.ts` |
| `APP_VERSION` | `'5.37.0'` | `supabase/functions/lalamove-token-refresh/uapi-direct.ts` |
| `APP_REVISION` | `'53700'` | `supabase/functions/lalamove-token-refresh/uapi-direct.ts` |
| `HCOUNTRY` | `'20000'` | `supabase/functions/lalamove-uapi/index.ts` |
| `HLANG` | `'pt_BR'` | `supabase/functions/lalamove-uapi/index.ts` |
| `APP_VERSION` | `'5.37.0'` | `supabase/functions/lalamove-uapi/index.ts` |
| `APP_REVISION` | `'53700'` | `supabase/functions/lalamove-uapi/index.ts` |
| `TIMEOUT_MS` | `25` | `supabase/functions/lalamove-uapi/index.ts` |
| `VERIFICATION_WINDOW_MS` | `2` | `supabase/functions/lalamove-uapi/session-health.ts` |
| `STATEMENT_PAGE_SIZE` | `20` | `supabase/functions/lalamove-uapi/statement-history.ts` |
| `WEBHOOK_MAX_AGE_MS` | `5` | `supabase/functions/lalamove-webhook/index.ts` |
| `RATE_LIMIT_WINDOW_MS` | `60000` | `supabase/functions/lalamove-webhook/replay.ts` |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | `supabase/functions/lalamove-webhook/replay.ts` |
| `RATE_LIMIT_BLOCK_DURATION_MS` | `300000` | `supabase/functions/lalamove-webhook/replay.ts` |
| `AGGREGATE_WINDOW_MS` | `60` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `MAX_REASONS` | `10` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `MAX_SAMPLES` | `3` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `MAX_SAMPLE_CHARS` | `300` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `SLOW_MS` | `3000` | `supabase/functions/mcp-query/index.ts` |
| `VERY_SLOW_MS` | `8000` | `supabase/functions/mcp-query/index.ts` |
| `AI_REQUESTS_PER_MINUTE` | `10` | `supabase/functions/route-analyzer/gate.ts` |
| `PAGE` | `1000` | `supabase/functions/singu-sync/index.ts` |
| `CONCORRENCIA` | `8` | `supabase/functions/singu-sync/index.ts` |
| `LOTE` | `1000` | `supabase/functions/singu-sync/index.ts` |
| `RATE_LIMIT_MAX` | `120` | `supabase/functions/telemetry-csp-report/index.ts` |
| `RATE_LIMIT_WINDOW_MS` | `60` | `supabase/functions/telemetry-csp-report/index.ts` |
| `MAX_BODY_BYTES` | `8192` | `supabase/functions/telemetry-csp-report/report.ts` |
| `MAX_REPORTS` | `5` | `supabase/functions/telemetry-csp-report/report.ts` |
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
| `const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000).toISOString();` | `src/hooks/useJobQueue.ts` |
| `const vinteQuatroHorasAtras = new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString();` | `src/hooks/useJobQueue.ts` |
| `staleTime: 24 * 60 * 60_000,` | `src/hooks/useLalamove.ts` |
| `staleTime: 24 * 60 * 60_000, // 24h` | `src/hooks/useLalamove.ts` |
| `staleTime: 5 * 60 * 1000,` | `src/hooks/useLalamove.ts` |
| `const STATIC_IMAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000;` | `src/hooks/useMapbox.ts` |
| `const interval = setInterval(() => runAnalysis(true), 5 * 60 * 1000);` | `src/hooks/usePredictiveAnalysis.ts` |
| `supabase.from("driver_incidents").select("id, severity, created_at").eq("resolved", false).gte("created_at", new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toIS …` | `src/hooks/usePredictiveAnalysis.ts` |
| `}, { timeout: 2000 });` | `src/hooks/usePrefetch.ts` |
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
| `const expiresAt = new Date(Date.now() + 5 * 60 * 1000).toISOString(); // 5 minutes` | `src/hooks/useWebAuthn.ts` |
| `timeout: 60000,` | `src/hooks/useWebAuthn.ts` |
| `const dayMs = 24 * 60 * 60 * 1000;` | `src/hooks/advancedReports/resumos.ts` |
| `const TIMEOUT = 2000;` | `src/integrations/supabase/previewAuthStorage.ts` |
| `const timeout = setTimeout(() => controller.abort(), 4000);` | `src/lib/cep.ts` |
| `const threshold = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();` | `src/pages/AdminTelemetriaPage.tsx` |
| `setTimeout(() => { navigate('/'); }, 3000);` | `src/pages/ResetPasswordPage.tsx` |
| `return remaining > 0 && remaining < 30 * 60 * 1000; // within 30 min` | `src/pages/dashboard/useDashboardDerived.ts` |
| `ORDER_TIMEOUT: 5,` | `src/types/lalamove.ts` |
| `export const STATE_TTL_MS = 15 * 60 * 1000;` | `supabase/functions/_shared/bitrix24-oauth-state.ts` |
| `const local = new Date(date.getTime() - 3 * 60 * 60_000);` | `supabase/functions/_shared/messaging/notify-driver.ts` |
| `export const REVOKE_AFTER_MS = 10 * 60 * 1000;` | `supabase/functions/geo-admin/rotation.ts` |
| `patch.token_expires_at = new Date(Date.now() + EXPIRY_HOURS * 60 * 60 * 1000).toISOString();` | `supabase/functions/lalamove-token-refresh/index.ts` |
| `token_expires_at: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),` | `supabase/functions/lalamove-uapi/index.ts` |
| `export const VERIFICATION_WINDOW_MS = 2 * 60 * 60 * 1000;` | `supabase/functions/lalamove-uapi/session-health.ts` |
| `const WEBHOOK_MAX_AGE_MS = 5 * 60 * 1000; // 5 minutes` | `supabase/functions/lalamove-webhook/index.ts` |
| `export const AGGREGATE_WINDOW_MS = 60 * 60 * 1000;` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `expires_at: new Date(Date.now() + 5 * 60 * 1000).toISOString(),` | `supabase/functions/passkey-login/index.ts` |
| `return json(req, { challenge, rpId, origin, timeout: 60000 });` | `supabase/functions/passkey-login/index.ts` |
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

### H.3 Limites de paginação

| Limite | Arquivo |
|---|---|
| 50 | `src/components/orders/OrderGeoEvents.tsx` |
| 1 | `src/components/orders/orderDetail/useOrderDetailData.ts` |
| 5000 | `src/components/webhooks/WebhookSecurityPanel.tsx` |
| 1 | `src/hooks/healthChecks.ts` |
| 20 | `src/hooks/useActiveAlerts.ts` |
| 10 | `src/hooks/useAnalyticsData.ts` |
| 100 | `src/hooks/useBitrix24.ts` |
| 50 | `src/hooks/useBitrix24.ts` |
| 100 | `src/hooks/useCachedStats.ts` |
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
| 1 | `src/hooks/useMessaging.ts` |
| 200 | `src/hooks/useMessaging.ts` |
| 60 | `src/hooks/useMessaging.ts` |
| 100 | `src/hooks/useNotificationHistory.ts` |
| 5000 | `src/hooks/useNotificationHistory.ts` |
| 50 | `src/hooks/usePendingApprovals.ts` |
| 100 | `src/hooks/usePredictiveAnalysis.ts` |
| 50 | `src/hooks/usePredictiveAnalysis.ts` |
| 500 | `src/hooks/useQueryTelemetry.ts` |
| 10000 | `src/hooks/useSLOMetrics.ts` |
| 1 | `src/hooks/useSystemHealth.ts` |
| 200 | `src/hooks/useUserDevices.ts` |
| 5000 | `src/hooks/useWebhookSecurityMetrics.ts` |
| 500 | `src/services/evaluations.ts` |
| 1 | `supabase/functions/_shared/messaging/auto-notices.ts` |
| 20 | `supabase/functions/_shared/messaging/auto-notices.ts` |
| 50 | `supabase/functions/_shared/messaging/auto-notices.ts` |
| 1 | `supabase/functions/_shared/messaging/notify-driver.ts` |
| 1 | `supabase/functions/bitrix24-process-queue/index.ts` |
| 10 | `supabase/functions/bitrix24-process-queue/index.ts` |
| 1 | `supabase/functions/check-driver-alerts/index.ts` |
| 50 | `supabase/functions/evaluate-driver/index.ts` |
| 3 | `supabase/functions/external-companies/index.ts` |
| 5 | `supabase/functions/job-worker/index.ts` |
| 9 | `supabase/functions/job-worker/index.ts` |
| 1 | `supabase/functions/lalamove-token-refresh/index.ts` |
| 1 | `supabase/functions/lalamove-uapi/index.ts` |
| 1 | `supabase/functions/lalamove-webhook/index.ts` |
| 20 | `supabase/functions/route-analyzer/index.ts` |
| 1 | `supabase/functions/send-notification/index.ts` |
| 1 | `supabase/functions/test-notification/index.ts` |
| 50 | `supabase/functions/test-notification/resolveDestino.ts` |
| 1 | `supabase/functions/test-notification/webhook.ts` |
| 200 | `supabase/functions/test-notification/webhook.ts` |
| 50 | `supabase/functions/zapp-callback/index.ts` |
| 1 | `supabase/functions/zapp-callback/ledger.ts` |

## I. Regras implícitas em mensagens de erro/validação

| Mensagem | Arquivo |
|---|---|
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
| : return  | `src/components/CommandPaletteEnhanced.tsx` |
| : return Bell;     case  | `src/components/CommandPaletteEnhanced.tsx` |
|                  className= | `src/components/admin/telemetry/ContractVersionUsagePanel.tsx` |
| >           <AlertCircle className= | `src/components/auth/ProtectedRoute.tsx` |
| Nenhum pedido selecionado possui contato de fornecedor/cliente. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| Não foi possível copiar: permissão de clipboard negada. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| Telefone inválido para o pedido ${order.internalOrderId \|\| order.lalamoveId}. | `src/components/dashboard/BatchActionsToolbar.tsx` |
| >       <div className= | `src/components/dashboard/CardBoundary.tsx` |
| Falha ao resgatar o cupom. | `src/components/lalamove/UapiCouponsPanel.tsx` |
| Informe o código do cupom. | `src/components/lalamove/UapiCouponsPanel.tsx` |
| Erro ao Carregar | `src/components/map/MapSettingsPanel.tsx` |
| Erro ao Salvar | `src/components/map/MapSettingsPanel.tsx` |
| ,     label:  | `src/components/notifications/NotificationPreferences.tsx` |
| Não foi possível enviar a notificação | `src/components/notifications/SoundSettingsPanel.tsx` |
| Endereço encontrado sem coordenada — selecione outro resultado ou marque o ponto no mapa. | `src/components/orders/AddressAutocomplete.tsx` |
| Endereço localizado com precisão aproximada — confira o ponto no mapa antes de salvar. | `src/components/orders/AddressAutocomplete.tsx` |
| Não foi possível buscar os detalhes deste endereço. Tente novamente. | `src/components/orders/AddressAutocomplete.tsx` |
| Erro ao buscar corrida | `src/components/orders/FetchOrderDialog.tsx` |
| Arquivo tem ${totalBeforeLimit} IDs; serao importados os primeiros ${CSV_MAX_ROWS}. | `src/components/orders/ImportCSVDialog.tsx` |
| Erro ao ler CSV | `src/components/orders/ImportCSVDialog.tsx` |
| Nenhuma coluna de ID reconhecida no CSV | `src/components/orders/ImportCSVDialog.tsx` |
| Erro ao reenviar aviso | `src/components/orders/OrderGeoEvents.tsx` |
| >{approachEtaValidation.error}</p>             )}           </div>         </div>         <div className= | `src/components/orders/newOrder/GuardianSection.tsx` |
| >{approachRadiusValidation.error}</p>             )}           </div>           <div className= | `src/components/orders/newOrder/GuardianSection.tsx` |
| >               Servidor rejeitou este número: {serverFieldError.message}             </p>           )}         </div>       </div>       <div className= | `src/components/orders/newOrder/RecipientSection.tsx` |
| >               Servidor rejeitou este número: {serverFieldError.message}             </p>           )}         </div>       </div>       <div className= | `src/components/orders/newOrder/SenderSection.tsx` |
| O preço da cotação mudou | `src/components/orders/newOrder/useOrderSubmission.ts` |
| Resposta inválida da cotação | `src/components/orders/newOrder/useOrderSubmission.ts` |
| >           <p className= | `src/components/orders/orderDetail/DeliveryCodesSection.tsx` |
| Não foi possível copiar | `src/components/orders/orderDetail/DeliveryCodesSection.tsx` |
| Não foi possível copiar o link | `src/components/orders/orderDetail/OrderDetailHeader.tsx` |
| Erro na Avaliação | `src/components/orders/orderDetail/useDriverEvaluation.ts` |
| Erro ao adicionar bonus | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| Erro ao cancelar | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| Erro ao trocar motorista | `src/components/orders/orderDetail/useOrderActionsController.ts` |
|  className={cn(alertVariants({ variant }), className)} {...props} /> )); Alert.displayName =  | `src/components/ui/alert.tsx` |
| useChart must be used within a <ChartContainer /> | `src/components/ui/chart.tsx` |
| useHints must be used within a HintProvider | `src/components/ui/contextual-hints.tsx` |
| >       <CardContent className= | `src/components/ui/data-error-banner.tsx` |
|  className= | `src/components/ui/form-field.tsx` |
| Erro ao desfazer | `src/components/ui/undo-toast.tsx` |
| Erro ao desfazer ação | `src/components/ui/undo-toast.tsx` |
| Erro ao executar ação | `src/components/ui/undo-toast.tsx` |
| Falha ao exportar rejeições | `src/components/webhooks/WebhookSecurityPanel.tsx` |
| : { v1: newDeviceAlertV1, v2: newDeviceAlertV2 },    | `src/contracts/schemas.generated.ts` |
| useAchievementsSystem must be used within AchievementsProvider | `src/hooks/useAchievementsSystem.tsx` |
| Falha ao dispensar alerta. | `src/hooks/useActiveAlerts.ts` |
| Falha ao marcar alertas como lidos. | `src/hooks/useActiveAlerts.ts` |
| Falha ao reconhecer alerta. | `src/hooks/useActiveAlerts.ts` |
| Erro ao atualizar | `src/hooks/useAlertConfigurations.ts` |
| Erro ao criar | `src/hooks/useAlertConfigurations.ts` |
| Erro ao excluir | `src/hooks/useAlertConfigurations.ts` |
| Outra pessoa alterou esta configuração | `src/hooks/useAlertConfigurations.ts` |
| Erro ao carregar configurações | `src/hooks/useAlertSettings.ts` |
| Erro ao salvar configurações | `src/hooks/useAlertSettings.ts` |
| Esta solicitacao ja foi decidida por outro usuario. | `src/hooks/useApprovalActions.ts` |
| Falha ao adicionar à blacklist. | `src/hooks/useApprovalActions.ts` |
| Falha ao adicionar à whitelist. | `src/hooks/useApprovalActions.ts` |
| useAuth must be used within an AuthProvider | `src/hooks/useAuth.tsx` |
| Erro ao conectar | `src/hooks/useBitrix24.ts` |
| Erro ao sincronizar | `src/hooks/useBitrix24.ts` |
| Erro ao vincular | `src/hooks/useBitrix24.ts` |
| Não foi possível abrir a janela de autenticação. Permita pop-ups para continuar. | `src/hooks/useBitrix24.ts` |
| O Bitrix24 não concluiu a conexão. Tente conectar novamente. | `src/hooks/useBitrix24.ts` |
| Erro ao atualizar cache | `src/hooks/useCacheViews.ts` |
| , title: alert.title, subtitle: alert.message?.substring(0, 50), badge: { label: alert.severity, variant: alert.severity ===  | `src/hooks/useCommandPaletteSearch.ts` |
| Usuário não autenticado | `src/hooks/useContacts.ts` |
| Contagem por dia maior que a do periodo: limites de fuso inconsistentes | `src/hooks/useDeliveryMetrics.ts` |
| Aprovação Manual Necessária | `src/hooks/useDriverEvaluations.ts` |
| Falha ao registrar avaliação. | `src/hooks/useDriverEvaluations.ts` |
| Motorista Bloqueado | `src/hooks/useDriverEvaluations.ts` |
| Falha ao adicionar à blacklist. | `src/hooks/useDrivers.ts` |
| Falha ao adicionar à whitelist. | `src/hooks/useDrivers.ts` |
| Falha ao aprovar motorista. | `src/hooks/useDrivers.ts` |
| Falha ao atualizar motorista. | `src/hooks/useDrivers.ts` |
| Falha ao bloquear motorista. | `src/hooks/useDrivers.ts` |
| Falha ao remover da blacklist. | `src/hooks/useDrivers.ts` |
| Falha ao remover da whitelist. | `src/hooks/useDrivers.ts` |
| Failed to fetch stats | `src/hooks/useErrorLogs.ts` |
| Aprovação Manual Necessária | `src/hooks/useEvaluateDriver.ts` |
| Erro na Avaliação | `src/hooks/useEvaluateDriver.ts` |
| Motorista Bloqueado | `src/hooks/useEvaluateDriver.ts` |
| Resposta inesperada do avaliador de motoristas — avalie novamente ou verifique o status do motorista. | `src/hooks/useEvaluateDriver.ts` |
| Erro ao desfazer ação | `src/hooks/useGlobalUndo.tsx` |
| Falha ao atualizar incidente. | `src/hooks/useIncidents.ts` |
| Falha ao excluir incidente. | `src/hooks/useIncidents.ts` |
| Falha ao registrar incidente. | `src/hooks/useIncidents.ts` |
| Falha ao resolver incidente. | `src/hooks/useIncidents.ts` |
| Este job não está mais aguardando processamento (já foi concluído ou cancelado). | `src/hooks/useJobQueue.ts` |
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
| Erro ao atribuir role: ${error.message} | `src/hooks/usePermissions.ts` |
| Erro ao revogar role: ${error.message} | `src/hooks/usePermissions.ts` |
| ) {         window.location.href =  | `src/hooks/usePushNotifications.ts` |
| ,         ...data,       },     });   }, []);    return {     isSupported,     permission,     settings,     isEnabled: settings.enabled && permission ===  | `src/hooks/usePushNotifications.ts` |
| ,         priority: config.priority,         severity,         notificationType:  | `src/hooks/usePushNotifications.ts` |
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
| Sem conexão | `src/hooks/useServiceWorker.ts` |
| ,   HIGH:  | `src/hooks/useSoundSettings.ts` |
| ,   URGENT:  | `src/hooks/useSoundSettings.ts` |
| , label:  | `src/hooks/useSoundSettings.ts` |
| Erro ao testar notificação | `src/hooks/useTestNotification.ts` |
| Teste executado | `src/hooks/useTestNotification.ts` |
| Erro: ${error.message} | `src/hooks/useUserDevices.ts` |
| Autenticacao cancelada pelo usuario | `src/hooks/useWebAuthn.ts` |
| Erro ao registrar passkey: ${error.message} | `src/hooks/useWebAuthn.ts` |
| Erro ao remover passkey: ${error.message} | `src/hooks/useWebAuthn.ts` |
| Erro ao renomear: ${error.message} | `src/hooks/useWebAuthn.ts` |
| Erro na autenticacao: ${error.message} | `src/hooks/useWebAuthn.ts` |
| Este dispositivo já está registrado | `src/hooks/useWebAuthn.ts` |
| Falha ao criar credencial | `src/hooks/useWebAuthn.ts` |
| Falha ao obter chave pública | `src/hooks/useWebAuthn.ts` |
| Falha na autenticacao | `src/hooks/useWebAuthn.ts` |
| Registro cancelado pelo usuário | `src/hooks/useWebAuthn.ts` |
| Usuário não autenticado | `src/hooks/useWebAuthn.ts` |
| WebAuthn nao e suportado neste navegador | `src/hooks/useWebAuthn.ts` |
| WebAuthn não é suportado neste navegador | `src/hooks/useWebAuthn.ts` |
| Rota precisa de pelo menos 2 coordenadas | `src/hooks/mapbox/helpers.ts` |
| CEP incompleto na base pública | `src/lib/cep.ts` |
| CEP não encontrado | `src/lib/cep.ts` |
| Falha ao consultar CEP (${res.status}) | `src/lib/cep.ts` |
| Tempo esgotado ao consultar CEP | `src/lib/cep.ts` |
| Resposta vazia do gateway Lalamove | `src/lib/lalamove-api.ts` |
| seletor  | `src/lib/wcag.ts` |
| Erro ao gerar PDF | `src/pages/AdminTelemetriaPage.tsx` |
| Erro ao limpar dados antigos | `src/pages/AdminTelemetriaPage.tsx` |
| Nenhum dado para exportar | `src/pages/AdminTelemetriaPage.tsx` |
| Conta bloqueada por ${formatRemainingTime(lockResult.remainingSeconds)} após ${lockResult.attemptCount} tentativas falhadas. | `src/pages/AuthPage.tsx` |
| Conta temporariamente bloqueada. Tente novamente em ${formatRemainingTime(status.remainingSeconds)}. | `src/pages/AuthPage.tsx` |
| Email ou senha incorretos. | `src/pages/AuthPage.tsx` |
| Email ou senha incorretos. ${attemptsLeft} tentativa${attemptsLeft !== 1 ?  | `src/pages/AuthPage.tsx` |
| Erro ao entrar com Google:  | `src/pages/AuthPage.tsx` |
| Erro ao fazer login:  | `src/pages/AuthPage.tsx` |
| Erro ao processar fila | `src/pages/Bitrix24Page.tsx` |
| ; import { Progress } from  | `src/pages/CacheMonitoringPage.tsx` |
| Falha ao atualizar | `src/pages/ContactsPage.tsx` |
| Falha ao remover | `src/pages/ContactsPage.tsx` |
| Métricas indisponíveis: ${kpisComFalhaChave} | `src/pages/DashboardRedesigned.tsx` |
| Não foi possível carregar as métricas do dashboard | `src/pages/DashboardRedesigned.tsx` |
| Erro ao enviar email de recuperação. Tente novamente. | `src/pages/ForgotPasswordPage.tsx` |
| Erro ao adicionar país:  | `src/pages/GeoBlockingPage.tsx` |
| Erro ao remover país:  | `src/pages/GeoBlockingPage.tsx` |
| … +162 linhas — lista completa em `context.json` | |

## J. Controle de acesso no código (checagens de perfil/permissão)

| Valor comparado | Arquivo |
|---|---|
| `assistant` | `src/components/dashboard/AIRouteChatbot.tsx` |
| `user` | `src/components/dashboard/AIRouteChatbot.tsx` |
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
| `admin` | `src/lib/roles.ts` |
| `role` | `src/lib/roles.ts` |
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
| `driver` | `supabase/functions/_shared/messaging/dispatch.ts` |
| `driver` | `supabase/functions/_shared/messaging/router.ts` |
| `role` | `supabase/functions/_shared/messaging/router.ts` |
| `service_role` | `supabase/functions/geo-admin/index.ts` |
| `service_role` | `supabase/functions/geo-gateway/rate-limit.ts` |
| `true` | `supabase/functions/mcp-query/index.ts` |
| `service_role` | `supabase/functions/route-analyzer/gate.ts` |
| `delivery_contact` | `supabase/functions/send-notification/index.ts` |
| `service_role` | `supabase/functions/send-notification/index.ts` |
| `role` | `supabase/functions/send-notification/recipients.ts` |
| `string` | `supabase/functions/send-notification/recipients.ts` |
| `service_role` | `supabase/functions/simulate-driver-movement/index.ts` |
| `admin` | `supabase/migrations/20260813125422_795480be-987b-45ae-8e7f-e81ab020ce23.sql` |

## K. Testes como especificação (2874 testes em 309 arquivos — nomes completos em `context.json`)

| Arquivo | Testes | Exemplos do que o sistema DEVE fazer |
|---|---|---|
| `scripts/db-audit/check-migration-drift.test.mjs` | 76 | aceita migration com nome e SQL equivalentes no ledger · aceita registro legado sem name/statements, sem inventar evidencia · fixa arquivo legado por hash sem chamar seus bytes de conteudo historico · name-and-file-pinned falha para arquivo/nome alterado ou SQL recuperado no ledger … |
| `supabase/functions/_shared/contract.test.ts` | 61 | formato único de erro: estrutura consistente · [${name}] payload válido é aceito (v1) · [${name}] corpo vazio é aceito (contrato de corpo opcional) · [${name}] corpo que não é objeto retorna 422 no formato único … |
| `src/components/ui/__tests__/data-refresh-indicator.test.tsx` | 34 | DataRefreshIndicator · minimal: mostra tempo relativo quando nao ha erro nem refresh · minimal: mostra Erro quando error e informado · minimal: mostra Atualizando... durante refresh … |
| `src/lib/lalamoveUapiPayload.test.ts` | 34 | uapiData · desembrulha o payload cru da UAPI · continua aceitando o envelope do proxy externo legado · devolve undefined quando a UAPI recusa a chamada … |
| `src/components/map/__tests__/markerFactories.test.ts` | 31 | markerFactories · createClusterMarkerElement · escala tamanho logaritmicamente e usa cor crítica quando há criticos · renderiza badges por tipo de veículo ordenados por volume … |
| `src/types/__tests__/types.test.ts` | 29 | Type Contracts - Order · deve aceitar todas as propriedades obrigatórias · deve aceitar propriedades opcionais · deve validar todos os OrderStatus … |
| `src/components/ui/__tests__/sparkline.test.tsx` | 28 | Sparkline · nao renderiza com menos de 2 pontos · renderiza svg com aria-label de tendencia de queda · renderiza aria-label de tendencia de alta … |
| `supabase/functions/lalamove-webhook/security.test.ts` | 28 | [HMAC] FAIL-CLOSED: secret ausente rejeita mesmo com assinatura válida presente · [HMAC] assinatura correta é aceita · [HMAC] assinatura incorreta é rejeitada · [HMAC] prefixo sha256= e caixa alta são normalizados … |
| `src/hooks/advancedReports/__tests__/resumos.test.ts` | 26 | buildFilterOptions · lista valores únicos ignorando nulos · buildPredicate · sem filtros aceita tudo … |
| `src/lib/__tests__/lalamoveOrderEdit.test.ts` | 26 | normalizeOrderStatus · mapeia aliases legados para o enum canônico · devolve null para valores desconhecidos · isTerminalStatus … |
| `src/components/ui/__tests__/undo-toast.test.tsx` | 25 | useUndoableAction · executa a acao e expoe resultado e canUndo · usa titulo customizado e duracao do toast · limpa canUndo depois do timeout … |
| `src/lib/__tests__/exportUtils.test.ts` | 25 | exportToCSV · não deve fazer nada com array vazio · deve gerar CSV com headers corretos · deve escapar valores com vírgula … |
| `src/pages/advancedReports/__tests__/reportsSections.test.tsx` | 25 | fmtCurrency · formata em reais e trata valor zero · StatsCards · KpiCard mostra rótulo, valor e dica … |
| `supabase/functions/external-db-bridge/index.test.ts` | 25 | classifySeverity: error takes priority · classifySeverity: very_slow threshold at 8000ms · classifySeverity: slow threshold at 3000ms · classifySeverity: normal for fast queries … |
| `supabase/functions/_shared/channels/zapp.test.ts` | 23 | zapp: envia POST com Bearer, número só com dígitos e corpo JSON · zapp: omite instance quando ausente · zapp: destinatário vazio não chama a API · zapp: erro HTTP devolve status e trecho do corpo … |
| `src/components/admin/telemetry/__tests__/AdminTelemetriaPage.test.tsx` | 22 | AdminTelemetriaPage · renders page header · renders stat cards · renders filter controls … |
| `src/components/auth/ProtectedRoute.test.tsx` | 22 | ProtectedRoute · não renderiza o filho enquanto o AAL está carregando (loadingAAL true) · renderiza o filho quando tudo carrega e não exige verificação MFA · redireciona para /mfa-verify quando requireMFA e needsMFAVerification … |
| `src/components/orders/newOrder/__tests__/newOrderSections.test.tsx` | 22 | newOrder/constantes · toLocalInputValue devolve o formato aceito por datetime-local · vehicleTypesForCity só devolve serviços da praça, com peso e cobertura · stopCoordinates não envia coordenada quando o autocomplete não resolveu … |
| `supabase/functions/geo-gateway/mapbox.test.ts` | 22 | autocomplete: Search Box suggest normalizado, sessão exigida, units=0 (sessão conta no gateway) · placeDetails: retrieve → endereço com componentes, precisão exact, routable_point, não retível · geocode: temporário vs permanent decide sku e retainable; structured input vira parâmetros v6 · route: Directions driving-traffic, polyline6 decodificada, legs … |
| `supabase/functions/job-worker/eta-delay.test.ts` | 22 | ETA_DELAY: agendado no passado e ETA de 45 min emite o alerta · ETA_DELAY: chegada dentro da tolerancia de 15 min nao gera alerta · ETA_DELAY: pedido sem scheduled_at nao tem referencia de atraso · ETA_DELAY: pedido encerrado nao atrasa … |
| `src/components/ui/__tests__/accessible-card.test.tsx` | 20 | AccessibleCard · renderiza como article quando nao ha onClick · renderiza como button focavel quando ha onClick · dispara onClick ao clicar … |
| `src/hooks/useGeoSearch.test.tsx` | 20 | useAddressSearchBox · busca sugestÃµes com action autocomplete e session_token · isError fica true quando a busca de sugestÃµes falha (ex.: 429) · retrieve manda o mesmo session_token do autocomplete e depois renova para a prÃ³xima sessÃ£o … |
| `src/lib/__tests__/roles.test.ts` | 20 | roleHierarchy · admin > manager > operator > viewer · ROLE_ORDER é a sequência crescente dos papéis · roleLevel … |
| `src/utils/__tests__/timeUtils.test.ts` | 20 | getElapsedTime · deve calcular segundos corretamente · deve calcular minutos corretamente · deve calcular horas corretamente … |
| `supabase/functions/_shared/messaging/dispatch.test.ts` | 20 | etapa 145: modo sombra decide o canal e nao envia nada · etapa 88: a rota do banco define a ordem (cancelamento sai por SMS) · etapa 88: whatsapp desligado no kill switch sobra o SMS · etapa 79: numero sem whatsapp nao insiste no whatsapp … |
| `supabase/functions/_shared/messaging/router.test.ts` | 20 | etapa 88: ORDER_CANCELLED para o motorista sai por whatsapp e cai para sms · etapa 88: evento ou papel sem rota nao envia nada · etapa 88: rota desabilitada devolve lista vazia (desligado e desligado) · etapa 88: resolveChannels nao devolve a referencia interna do catalogo … |
| `src/components/map/__tests__/googleLayers.test.ts` | 19 | toGooglePath (etapa 77) · converte expected_route em path do Google · devolve path vazio para rota ausente ou corrompida (nunca Polyline quebrada) · buildTrailPath (etapa 77) … |
| `src/components/orders/csvImport.test.ts` | 19 | detectIdColumn · nao adivinha a primeira coluna quando nada e reconhecido · reconhece os cabecalhos do projeto · extractOrderIds … |
| `supabase/functions/_shared/messaging/auto-notices.test.ts` | 19 | M6: pedido de 2 paradas nao gera aviso de proxima parada · M6: multi-parada com parada em aberto gera aviso · M6: multi-parada sem parada em aberto nao gera aviso · M11: avisa uma vez o pedido agendado dentro de 30 min … |
| `src/components/admin/telemetry/__tests__/TelemetryCharts.test.tsx` | 18 | TelemetryCharts · renders nothing when rows are empty · renders charts when rows have data · groups by table correctly … |
| `src/components/map/__tests__/mapLayers.test.ts` | 18 | setupMapLayers · adiciona sources e layers de zonas de risco, heatmap e geofence · adiciona a camada de tráfego somente quando showTraffic=true · é idempotente: não recria sources já existentes … |
| `src/lib/lalamoveValidation.test.ts` | 18 | validateScheduleAt · aceita string vazia como imediato · rejeita data inválida · rejeita %s minutos à frente (< 30) … |
| `src/lib/__tests__/lalamoveCanonical.test.ts` | 18 | lalamoveCatalog · cobre os 14 serviceTypes oficiais · valida type guards · respeita disponibilidade por cidade … |
| `supabase/functions/zapp-callback/payload.test.ts` | 18 | unwrapPayload desembrulha data e aceita raiz plana · message.status valido vira escrita de status · message.status com status desconhecido e ignorado sem perder id · status em maiuscula e normalizado … |
| `supabase/functions/_shared/phone.test.ts` | 17 | normaliza celular com máscara · normaliza celular já com DDI · normaliza celular cru e remove zero de discagem · normaliza telefone fixo de 10 dígitos … |
| `supabase/functions/lalamove-api/coordinates.test.ts` | 17 | stopsCoords converte as coordenadas string da Lalamove em numero · stopsCoords preserva a ordem das paradas (indice = stop_index) · stopsCoords anula 0,0 — placeholder que a Lalamove rejeita · stopsCoords anula coordenada invalida em vez de gravar NaN … |
| `supabase/functions/lalamove-gateway/route.test.ts` | 17 | nenhuma ação do cliente cai em 400 por ser desconhecida · uapi.getStatus ( · testConnection ( · uapi.getOrders ( … |
| `scripts/db-audit/register-migration.test.mjs` | 16 | splitStatements respects dollar-quoted function bodies (does not split on internal semicolons) · splitStatements strips line comments but preserves them inside dollar-quoted bodies · buildInsertSql picks a dollar-quote tag that does not collide with the statement body · parseMigrationFile rejects a filename that does not match the version_name.sql convention … |
| `src/components/orders/orderDetail/__tests__/orderDetailSections.test.tsx` | 16 | OrderDetailHeader · mostra o id interno e o id Lalamove · cai para o id Lalamove no titulo quando nao ha id interno · sem link de rastreio nao aparece o botao Rastrear … |
| `src/lib/__tests__/lalamoveCatalogCities.test.ts` | 16 | matriz servico x cidade (conferida com a API real) · Curitiba oferece exatamente os 6 servicos que a API lista · Sao Paulo oferece os 14 servicos · LALAGOFOUR existe so em RIO e SAO (nao em BHZ/CWB) … |
| `src/lib/__tests__/lalamoveReasons.test.ts` | 16 | motivos canônicos Lalamove · todo motivo tem rótulo PT-BR (nenhum fallback para o código) · não há códigos duplicados dentro de cada lista · as opções de UI espelham exatamente o contrato … |
| `supabase/functions/_shared/messaging/inbound-actions.test.ts` | 16 | etapa 114: confirmacao carimba o pedido e abre evento de rastreio · etapa 114: chegada carimba driver_arrived_at · etapa 114: problema abre incidente, nao confirmacao · etapa 114: atraso sem avaria e LATE_DELIVERY e severidade MEDIUM … |
| `scripts/db-audit/check-grants-fresh.test.mjs` | 15 | aceita baselines identicas · ignora mudanca so em metadados (generated_at/note/how_to_regenerate) · falha quando um grant novo aparece no banco (anon_execute) · falha quando um grant e removido do banco (anon_table_select) … |
| `scripts/db-audit/check-manifest-fresh.test.mjs` | 15 | aceita manifesto identico apesar da ordem e do generated_at · detecta objeto novo na secao  · detecta alteracao de default pelo hash · detecta constraint removida do banco … |
| `src/components/orders/AddressAutocomplete.test.tsx` | 15 | AddressAutocomplete — estados de falha (etapa 40) · 429 mostra  · erro sem status (rede) tem mensagem distinta do 429 · sem resultado e sem falha sugere incluir número ou CEP … |
| `src/components/ui/__tests__/pull-to-refresh.test.tsx` | 15 | PullToRefresh · renderiza o conteudo · nao mostra indicador antes de puxar · mostra texto de puxar ao iniciar o gesto … |
| `src/hooks/__tests__/useContractVersionUsage.trend.test.ts` | 15 | detectTrend — alerta de reversão de uso v1 · marca amostra insuficiente com menos de 4 pontos válidos · não alerta quando a proporção está descendo · não alerta quando a proporção é estável em zero … |
| `src/hooks/__tests__/useMapSettings.test.ts` | 15 | useMapSettings Persistence · should load default values initially · should update state when setters are called · should load settings from supabase for a specific context (driver/delivery) … |
| `src/lib/format.test.ts` | 15 | formatCurrency · usa a moeda do dado, nao BRL fixo · cai para BRL quando a moeda nao vem · trata nulo e invalido como zero … |
| `src/lib/ipValidation.test.ts` | 15 | isValidIpv6 · aceita o exemplo do proprio formulario e outras formas abreviadas · recusa endereco invalido · validateIpOrCidr … |
| `src/lib/utils.test.ts` | 15 | deve combinar classes simples · deve lidar com valores undefined · deve lidar com valores null · deve lidar com condicionais … |
| `src/lib/__tests__/lalamoveTimeline.test.ts` | 15 | normalizeOrderStatus · mapeia aliases legados e UAPI · retorna null para valores inválidos · buildOrderTimeline … |
| `src/lib/__tests__/orderSearch.test.ts` | 15 | escapeFilterValue · escapa os caracteres que reescrevem o filtro do PostgREST · mantém texto comum intacto · buildOrdersFilter … |
| `supabase/functions/_shared/auth.test.ts` | 15 | user_metadata.role nao promove ninguem (escalonamento por updateUser) · admin reconhecido por user_roles mesmo sem claim de papel · app_metadata.role so decide quando vem da Auth API · getUser falhando nao derruba o admin: getClaims resolve o sub … |
| `supabase/functions/_shared/bitrix24-token.test.ts` | 15 | tokenExpirado: data no passado expira · tokenExpirado: data no futuro vale · tokenExpirado: data vazia conta como expirada · tokenExpirado: data ilegivel conta como expirada … |
| `supabase/functions/geo-gateway/google.test.ts` | 15 | autocomplete: Places API (New) normalizado; sessionToken passado; units=0 com sessão · autocomplete: sem session_token conta units=1 (sem sessão paga) · placeDetails: componentes mapeados (número/rua/bairro sublocality_level_1/cidade/UF/CEP), retainable=true · geocode: ROOFTOP vira precisão exact; structured monta address_line1+city+state+postal_code … |
| `supabase/functions/geo-gateway/resolver.test.ts` | 15 | primário configurado é escolhido; Google sem chave cai para fallback Mapbox · orçamento estourado: fallback usável assume; sem fallback → 429 · off → 503 com mensagem clara; validate só existe no Google · auto: escolhe quem tem cota grátis; empate → mapbox; sem cota → o primeiro usável … |
| `scripts/db-audit/check-realtime-subscriptions.test.mjs` | 14 | extracts direct channel and shared-hook subscriptions from TypeScript · fails closed for dynamic schemas and object spreads · resolves const event aliases and bracket/bound on calls · resolves imported wrapper aliases and namespaces … |
| `src/components/map/hooks/__tests__/useMapMarkers.test.ts` | 14 | useMapMarkers · cria um marker por veículo quando o mapa está vivo · não cria markers enquanto o loading do mapa é true · não toca em mapa destruído (regressão do appendChild no StrictMode) … |
| `src/hooks/__tests__/useRecentOrders.test.ts` | 14 | useRecentOrders · deve buscar e mapear pedidos corretamente · deve calcular paginação corretamente · deve lidar com driver null … |
| `src/lib/money.test.ts` | 14 | sumCents · soma valores sem perder centavo · acumula 1000 parcelas de 0,01 exatamente em 10,00 · ignora nulos e negativos ja tratados pelo chamador … |
| `supabase/functions/_shared/messaging/inbound.test.ts` | 14 | etapa 113: id da opcao tem prioridade sobre qualquer palavra · etapa 113: digito escolhe a opcao oferecida no envio · etapa 113: digito sem mapa de opcoes nao vira escolha · etapa 113: variacoes de chegada caem na mesma intencao … |
| `supabase/functions/geo-gateway/error-monitor.test.ts` | 14 | shouldAlert: taxa abaixo do limite não dispara · shouldAlert: taxa exatamente no limite não dispara (é > 5%, não >=) · shouldAlert: taxa acima do limite dispara · shouldAlert: amostra pequena não dispara mesmo com 100% de erro … |
| `scripts/db-audit/database-identity.test.mjs` | 13 | fingerprint versionado corresponde ao projeto oficial documentado · extrai project-ref do host direto sem depender de senha · extrai project-ref do usuario do pooler · rejeita host parecido que nao e Supabase Cloud … |
| `src/components/alerts/__tests__/alertsSections.test.tsx` | 13 | AlertsHeader · dispara a ação global de marcar todos como lidos · desabilita  · AlertsStatsCards … |
| `src/hooks/useAnalyticsData.test.ts` | 13 | analyticsChange (A-059) · nao devolve variacao inventada: sem base de comparacao = null · pedidos subindo 25% · alertas caindo pela metade … |
| `src/hooks/__tests__/useLoginLockout.test.ts` | 13 | useLoginLockout · deve mapear checkLockout corretamente · deve retornar fallback no erro de checkLockout · deve mapear recordFailedAttempt corretamente … |
| `src/lib/__tests__/activeDeliveries.test.ts` | 13 | fonte unica de active_tracking (etapa 229) · duas assinaturas simultaneas fazem uma unica consulta · o hook do mapa consome a fonte em vez de abrir a sua propria consulta · a consulta traz coordenadas de coleta/entrega para o mapa desenhar a rota … |
| `supabase/functions/lalamove-api/geocode-fallback.test.ts` | 13 | geocodeAddress devolve coordenada e place_id do gateway · geocodeAddress marca revisao quando o endereco nao tem numero · geocodeAddress marca revisao com precisao baixa · geocodeAddress nao marca revisao com precisao exact e numero … |
| `supabase/functions/lalamove-webhook/replay.test.ts` | 13 | [idempotencia] o mesmo corpo entregue duas vezes gera a mesma chave · [idempotencia] qualquer byte diferente muda a chave · [idempotencia] a chave e SHA-256 em hexadecimal (64 chars) · [idempotencia] corpo vazio e aceito e tem chave estavel … |
| `supabase/functions/zapp-callback/ledger.test.ts` | 13 | status delivered atualiza a linha e grava delivered_at · status atrasado nao regride o ledger · status de mensagem desconhecida nao inventa linha · status failed grava failed_at e o codigo do erro … |
| `supabase/functions/zapp-callback/security.test.ts` | 13 | parseSignatureHeader le t e v1 · parseSignatureHeader aceita espacos e ordem invertida · parseSignatureHeader rejeita header ausente ou malformado · timingSafeEqual compara conteudo e tamanho … |
| `src/hooks/__tests__/usePendingApprovals.test.ts` | 12 | usePendingApprovals · deve buscar e mapear aprovações pendentes · deve lidar com driver e order null · deve propagar erro do supabase … |
| `src/pages/alert-configurations/AlertConfigCard.test.tsx` | 12 | AlertConfigCard — eventos geo (etapa 72) · mostra rótulo em PT-BR para os 8 tipos geo, não o alert_type cru · renderiza o preview com os valores de exemplo, sem deixar {{ }} no texto · preserva variável desconhecida no preview em vez de apagar … |
| `src/pages/mapsSettings/__tests__/geoComponents.test.tsx` | 12 | GeoFunctionMatrix · mostra esqueleto enquanto carrega · lista as funções com provedor titular e reserva · sem permissão de escrita desabilita os seletores … |
| `supabase/functions/_shared/template.test.ts` | 12 | renderTemplate: substitui as variaveis do template PT-BR de coleta · renderTemplate: placeholder sem valor e preservado, nunca vira undefined · renderTemplate: null e string vazia tambem preservam o placeholder · renderTemplate: aceita espacos dentro das chaves … |
| `supabase/functions/job-worker/eta-cadence.test.ts` | 12 | nunca medido: nao pula (primeira medicao sempre acontece) · ETA na janela de aproximacao sempre mede, mesmo recem-medido e parado · ETA 15 (fronteira) ainda mede; 16 ja entra na regra de custo · motorista andou mais de 300 m: mede mesmo com ETA alto … |
| `supabase/functions/lalamove-token-refresh/snapshot-watchdog.test.ts` | 12 | [watchdog] coleta recente mantém o painel servido e sem alerta · [watchdog] fronteira de 120 min ainda é considerada saudável · [watchdog] 121 min já alerta: é o que evita carteira congelada em silêncio · [watchdog] snapshot vazio alerta mesmo sem data … |
| `supabase/functions/passkey-login/verify.test.ts` | 12 | assercao valida autentica o dono da credencial e consome o challenge · assinatura adulterada e 401 e nada e consumido · credencial de outra chave nao autentica (assinatura de terceiro) · origin diferente e 401 (cerimonia de outro site) … |
| `supabase/functions/send-notification/static-map.test.ts` | 12 | só as aproximações levam imagem · markers na ordem coleta → entrega → motorista, com rota quando há 2+ pontos · rota de um ponto só não vira path (path exige 2) · sem nenhum ponto não gera request (Google exige center/markers/path) … |
| `scripts/db-audit/psql-environment.test.mjs` | 11 | separates URI parameters, preserves TLS and hides credentials in private temporary passfile · cleans the exact temporary password file on child failure · IPv6, escaped usernames/databases and empty password preserve libpq semantics · rejects URI overrides/ambiguous options: ${query.split( … |
| `src/components/map/hooks/useMapMarkers.route-cleanup.test.ts` | 11 | removeRouteLayer · remove a camada ANTES da source (o Mapbox recusa a ordem inversa) · nao explode quando o estilo ja trocou e nada existe · engole o erro quando o estilo esta no meio de uma troca … |
| `src/hooks/useSLOAvailability.test.ts` | 11 | availabilityPercent (A-044) · nunca fica negativo nem passa de 100, mesmo com mais falhas que requisicoes · calcula o percentual simples · sem requisicoes e 100 (nada falhou) … |
| `src/hooks/__tests__/themeSettings.test.ts` | 11 | etapa 243 — migracao da chave legada · le o objeto de theme-settings (mode + schedule), nao a string · JSON corrompido na chave legada cai para a chave global · sem nada salvo comeca em auto … |
| `src/lib/geo-gateway.test.ts` | 11 | countMapLoad · chama geo-gateway com a action count-map-load e o provider informado · nunca lança quando invoke retorna error (telemetria best-effort) · nunca lança quando invoke rejeita (ex.: rede fora) … |
| `src/lib/orderErrors.test.ts` | 11 | parseOrderError · identifica telefone do remetente (guard server) · identifica telefone do destinatário e captura o índice · mapeia INVALID_PHONE_NUMBER da API Lalamove … |
| `supabase/functions/_shared/channels/sms.test.ts` | 11 | toGsm7 remove acento para nao pagar 2 segmentos · smsSegments conta 160 no primeiro e 153 nos seguintes · composeSmsText corta no espaco e sinaliza truncamento · composeSmsText nao trunca mensagem curta … |
| `supabase/functions/geo-admin/rotation.test.ts` | 11 | tokenKind separa segredo, publico e temporario · kindOfListedToken usa  · tokenFingerprint nao expoe o valor: prefixo, sufixo e tamanho · tokenFingerprint aguenta valor curto e vazio sem estourar … |
| `supabase/functions/test-notification/webhook.test.ts` | 11 | URL sai de alert_configurations pelo alertType, nao do corpo · configuracao sem URL devolve null (edge cai no fallback do corpo) · falha de leitura e sinalizada (edge para, nao usa o corpo) · URL configurada no alerta sempre vence o corpo … |
| `scripts/db-audit/seguranca-processo.test.mjs` | 10 | resolverExecutavel devolve caminho absoluto existente igual ao do shell · resolverExecutavel lanca para comando inexistente · estaDentro aceita a raiz e subpastas · estaDentro recusa  … |
| `scripts/lib/seguranca-processo.test.mjs` | 10 | resolverExecutavel devolve caminho absoluto existente igual ao do shell · resolverExecutavel lanca para comando inexistente · estaDentro aceita a raiz e subpastas · estaDentro recusa  … |
| `src/components/layout/sidebar-config.test.ts` | 10 | buildVisibleCategories · admin enxerga todos os itens cadastrados · viewer nao recebe item nem categoria que exige admin ou manager · manager enxerga itens de manager e nao os de admin … |
| `src/components/map/hooks/__tests__/useTrackingData.test.ts` | 10 | useTrackingData · faz o fetch inicial e popula trackingData/allTrackingData · filtra por tipo de veículo · filtra por status STOPPED … |
| `src/hooks/__tests__/useRegionResolver.test.ts` | 10 | coordKey · arredonda para 3 casas decimais (~110m) · agrupa coordenadas muito próximas na mesma chave · gera chaves distintas para pontos distantes … |
| `src/lib/edge-error.test.ts` | 10 | parseEdgeError · lê o formato único de erro do body do FunctionsHttpError · retorna null para erro que não é FunctionsHttpError · retorna null quando o body não traz nem  … |
| `src/lib/roleAssignment.test.ts` | 10 | roleAssignment · aceita UUID canonico e recusa texto livre · explica cada motivo de recusa em PT-BR · normaliza o que foi colado … |
| `src/lib/__tests__/lalamoveSpecialRequests.parity.test.ts` | 10 | matriz de special requests: tela x edge · cobre exatamente as serviceTypes do catálogo · é idêntica, código por código, em todos os veículos · não contém os códigos inventados da matriz antiga da edge … |
| `src/lib/__tests__/previewHosts.test.ts` | 10 | isPreviewHost · reconhece localhost e 127.0.0.1 · reconhece host exato de preview sem distinguir maiuscula · reconhece sufixo de preview … |
| `src/lib/__tests__/uapiErrors.test.ts` | 10 | uapiErrors · traduz os códigos da família de cupons (qp) · marca 10007 e 10001 como falhas críticas de autenticação · faz fallback seguro para códigos desconhecidos … |
| `src/pages/MessagingSettingsPage.test.tsx` | 10 | MessagingSettingsPage (etapas 141-151 do plano de mensageria) · mostra carregamento enquanto a configuracao nao chegou · erro de leitura mostra o motivo e o botao de tentar novamente · config salva lista os bloqueios que impedem o envio real … |
| `src/pages/error-state.test.tsx` | 10 | estado de erro em paginas de dados (item 421) · SystemHealthPage: falha mostra aviso e botao de tentar novamente em vez de tela vazia · SystemHealthPage: enquanto carrega mostra o indicador de carregamento · ContactsPage: falha na listagem mostra aviso e botao de tentar novamente … |
| `supabase/functions/_shared/guardian-freshness.test.ts` | 10 | tracking atualizado agora conta como fresco · tracking dentro da janela conta como fresco (limite inclusive) · tracking orfao de meses e recusado · um minuto alem da janela recusa … |
| `supabase/functions/_shared/orderStatus.test.ts` | 10 | mapLalamoveStatus: DELIVERING vira ON_GOING (nao um terceiro nome) · mapLalamoveStatus: desconhecido devolve null em vez de  · decideTransition: evento atrasado nao reabre pedido entregue · decideTransition: cancelado nao volta para em transito … |
| `supabase/functions/_shared/messaging/inbound-event.test.ts` | 10 | M4: responder 1 e coleta confirmada · M4: responder 2 e problema · M2: responder 1 e confirmacao de que esta a caminho · M10: 1 e transito, 2 e problema no veiculo … |
| `supabase/functions/_shared/messaging/notify-driver.test.ts` | 10 | etapa 86: pedido vira variaveis do catalogo · etapa 86: pedido incompleto nao inventa valor nem placeholder vazio · etapa 86: pedido sem uuid nao consulta nada · motorista desconhecido nao gera mensagem … |
| `supabase/functions/_shared/messaging/registry.test.ts` | 10 | etapa 88: tabela ausente devolve o catalogo do codigo · etapa 88: tabela vazia tambem cai no catalogo do codigo · etapa 88: rota do banco e lida e canal desconhecido e descartado · etapa 145: rota desligada continua vindo do banco com is_enabled falso … |
| `scripts/db-audit/check-screen-permission-db-guards.test.mjs` | 9 | cruza permissao e papel da tela com a trava no banco e marca TRAVADA / SEM TRAVA · ignora papel ARIA, papel de mensagem e permissao que so aparece em teste da tela · declara o vocabulario de papeis lido do enum app_role · resume a contagem e lista a trava do banco que a tela ainda nao usa … |
| `src/components/map/__tests__/MapSettingsPanel.test.tsx` | 9 | MapSettingsPanel Integration · renders correctly when shown · updates sliders correctly · handles save action with loading state … |
| `src/components/map/liveMap/__tests__/liveMapPieces.test.tsx` | 9 | componentes e hooks da etapa 168 (LiveMap) · LiveMapMetricsHud mostra ativos, alertas, media e parados · LiveMapMetricsHud usa travessao quando nao ha veiculo em movimento · LiveMapControlBar dispara cada alternancia … |
| `src/components/ui/__tests__/form-field.test.tsx` | 9 | FormField (etapa 115) · associa o rotulo ao controle pelo id gerado · liga a mensagem de erro ao campo e marca aria-invalid · hint e erro convivem no aria-describedby, na ordem hint -> erro … |
| `src/hooks/useLalamoveUapi.test.ts` | 9 | extractOrderPage · lê data.order_base_info com valor, data e endereços reais · usa order_datetime_hts quando falta order_time e ignora item sem uuid · devolve o cursor opaco last_id, não o uuid do último item … |
| `src/hooks/__tests__/useActiveAlerts.test.ts` | 9 | useActiveAlerts · deve buscar alertas ativos corretamente · deve mapear null order_id/driver_id para undefined · deve lidar com is_read null defaulting para false … |
| `src/hooks/__tests__/useDeliveryMetrics.test.ts` | 9 | useDeliveryMetrics · deve calcular métricas de entrega corretamente · deve retornar zeros sem dados · deve propagar erro do supabase … |
| `src/hooks/__tests__/useGeo.contract.test.ts` | 9 | etapa 33 — hooks do contrato do geo-gateway · useGeocode devolve GeoAddress[] cru com o lugar tipado · useGeocode 404 vira lista vazia e não dispara abaixo de 3 caracteres · useRoute envia origin/destination/waypoints como objetos … |
| `src/hooks/__tests__/useGeo.test.ts` | 9 | useGeo · geocode converte GeoAddress[] em features no formato v5 (picker e autocomplete) · geocode 404 vira lista vazia (estado vazio da UI, não erro) · directions monta origin/destination/waypoints e preserva perfil explícito … |
| `src/hooks/__tests__/useTrackingHistory.test.ts` | 9 | useTrackingHistory · deve buscar histórico de tracking · deve lidar com erro graciosamente · deve limpar histórico … |
| `src/hooks/__tests__/useWebhookEvents.test.ts` | 9 | useWebhookEvents · deve buscar eventos sem filtros · deve retornar lista vazia · deve propagar erro … |
| `src/lib/localDay.test.ts` | 9 | localDayKey · agrupa um pedido da noite no dia local, nao no dia UTC · mantem o mesmo dia quando o horario UTC e o de Sao Paulo coincidem · aceita Date e trata o valor como instante real … |
| `src/lib/uapiSnapshot.test.ts` | 9 | describeSnapshotAge · marca leitura direta como ao vivo · mostra a idade da coleta em minutos · usa singular na primeira unidade … |
| `src/lib/__tests__/lalamoveContract.test.ts` | 9 | contrato Lalamove — fixtures reais · parseia a resposta de cotação preservando o TTL de 5 minutos · trata driverId vazio na criação como  · normaliza o status do webhook para o enum canônico … |
| `src/lib/__tests__/postgrest.test.ts` | 9 | escapeIlike · nao deixa virgula, parentese ou ponto quebrarem o filtro · neutraliza os curingas do ilike para o termo casar literalmente · escapa a propria contrabarra antes de tudo … |
| `supabase/functions/job-worker/geo-backfill-orders.test.ts` | 9 | grava coordenada de coleta e entrega e marca provedor/precisão · endereço sem número liga requires_address_review · precisão low liga requires_address_review · lado que já tem coordenada não é recotado nem sobrescrito … |
| `supabase/functions/new-device-alert/client-ip.test.ts` | 9 | x-forwarded-for com um salto devolve o proprio IP · x-forwarded-for com varios saltos devolve o cliente, nao o proxy · espacos em volta do valor sao removidos · cf-connecting-ip e usado quando nao ha x-forwarded-for … |
| `supabase/functions/route-analyzer/gate.test.ts` | 9 | getCaller reconhece service_role e o sub do usuario · service_role passa sem consultar user_roles · sem JWT e 401 · viewer recebe 403 (nao gasta IA) … |
| `supabase/functions/send-notification/fallback.test.ts` | 9 | bitrix24 nao e aceito como canal de fallback · canais que o dispatch conhece continuam aceitos · a lista cobre exatamente os cases do switch de dispatch · o laco de fallback recusa antes de chamar dispatch e registra o motivo … |
| `supabase/functions/send-notification/message-id.test.ts` | 9 | etapa 89: mesmo evento devolve o mesmo id (idempotência) · etapa 89: telefone com máscara não muda o id · etapa 89: eventos diferentes geram ids diferentes · etapa 89: papéis diferentes no mesmo telefone geram ids diferentes … |
| `supabase/functions/zapp-callback/inbound-exec.test.ts` | 9 | etapa 114: coleta carimba o pedido e grava evento de rastreio · etapa 114: carimbo nao sobrescreve o que ja aconteceu · etapa 114: problema vira incidente do motorista · etapa 114: sem posicao conhecida nao inventa evento de rastreio … |
| `src/components/map/__tests__/OrderTrackingMap.test.tsx` | 8 | OrderTrackingMap (etapa 58) · mostra aviso quando o token do Mapbox não está disponível · expõe a região com rótulo acessível quando há token · não quebra sem coordenadas nem rota … |
| `src/components/map/hooks/__tests__/useGoogleMapsLoader.test.ts` | 8 | useGoogleMapsLoader · reporta não configurado quando falta a chave do conector · respeita a chave injetada via env do conector · resolve imediatamente quando window.google já existe … |
| `src/components/map/hooks/__tests__/useMapboxToken.test.ts` | 8 | useMapboxToken · retorna o token quando a edge function responde com sucesso · expõe mensagem de sessão expirada quando a edge recusa com 401 · tenta de novo (no máximo 2 vezes) quando o servidor falha com 5xx … |
| `src/hooks/useEvaluateDriver.test.ts` | 8 | assertEvaluation (A-032) · aceita o payload plano que a edge devolve · aceita o atalho de blacklist (riskScore 10, autoBlocked true) · recusa o envelope antigo inventado em vez de estourar TypeError … |
| `src/hooks/useLalamoveStatus.test.ts` | 8 | buildLalamoveStatus · marca os dois canais conectados e usa o e-mail como usuário · não inventa usuário quando a UAPI não manda e-mail · canal rejeitado aparece desconectado … |
| `src/hooks/useMetrics.test.ts` | 8 | autoApprovalRate (M-099) · nao fica negativa quando a fila tem mais linhas que motoristas · conta motorista distinto, nao linha da fila · fila vazia = 100% de auto-aprovacao … |
| `src/hooks/__tests__/useApprovalActions.test.tsx` | 8 | etapa 094: decisao da fila de aprovacao · aprovar so afeta a solicitacao ainda pendente · segunda decisao nao sobrescreve: fila ja decidida vira erro tratado · etapa 189: whitelist e blacklist sao reversiveis … |
| `src/hooks/__tests__/useSLAMetrics.test.ts` | 8 | useSLAMetrics · etapa 248: conta motoristas distintos, nao linhas de rastreamento · consome a agregacao do banco em vez de baixar as linhas · devolve onTimeRate null quando nenhuma entrega e mensuravel … |
| `src/lib/deliveryDuration.test.ts` | 8 | deliveryDurationMinutes · mede do horario agendado ate a entrega · devolve null quando falta um dos horarios · descarta horario invertido em vez de transformar em atraso (Math.abs) … |
| `src/lib/onTimeRate.test.ts` | 8 | computeOnTimeRate · devolve null sem entrega concluida ou sem hora real · calcula sobre as entregas mensuraveis · onTimeRate … |
| `src/lib/phone.test.ts` | 8 | validateBrazilianPhone — casos válidos · aceita %s (nacional cru) · aceita 55 sem + como código do país · validateBrazilianPhone — rejeições … |
| `src/lib/postgrest.test.ts` | 8 | escape de filtro PostgREST (etapa 183) · escapa a virgula, que separa condicoes dentro de .or() · escapa parenteses, que abrem grupo de condicoes · escapa o ponto, que separa coluna.operador.valor … |
| `src/lib/__tests__/shortcuts.test.ts` | 8 | registro de atalhos (etapa 133) · o registro de producao esta valido · detecta a mesma combinacao registrada duas vezes · detecta o mesmo id registrado duas vezes … |
| `supabase/functions/_shared/contract.integration.test.ts` | 8 | [I/O] todo contrato do registro tem caso missing e wrongType validos · [I/O][${c.fn}] campo ausente → 422 formato único · [I/O][${c.fn}] tipo incorreto → 422 no campo ${c.wrongTypeField} · [I/O][${c.fn}] compat: v1 e v2 rejeitam o inválido identicamente … |
| `supabase/functions/bitrix24-process-queue/concurrency.test.ts` | 8 | atividade: primeira transicao cria · atividade: mesma transicao no mesmo deal NAO duplica · atividade: status diferente no mesmo deal cria · atividade: mesmo status em OUTRO deal cria (a chave e o par deal+status) … |
| `supabase/functions/lalamove-webhook/orderStatusUpdate.test.ts` | 8 | etapa 093: em pedido pendente a atribuicao grava MATCHED e a linha do historico · etapa 093: troca de motorista em pedido vivo vira linha de historico, sem regredir status · etapa 093: DRIVER_ASSIGNED atrasado NAO rebaixa pedido concluido · etapa 093: pedido inexistente nao vira escrita fantasma … |
| `supabase/functions/lalamove-webhook/signatureAggregate.test.ts` | 8 | windowStart alinha a janela em multiplos exatos · previousWindowStart devolve a janela anterior · primeira recusa da janela cria a linha com count 1 · recusa seguinte incrementa a contagem da MESMA linha … |
| `supabase/functions/send-notification/quiet-hours.test.ts` | 8 | [quiet-hours] dentro da janela (10:00 UTC = 07:00 local, início inclusive) · [quiet-hours] 1 min antes do início é fora da janela · [quiet-hours] fim é exclusivo (23:00 UTC = 20:00 local) · [quiet-hours] madrugada (01:00 UTC = 22:00 local do dia anterior) é fora da janela … |
| `supabase/functions/test-notification/resolveDestino.test.ts` | 8 | whatsapp dentro da configuracao e aceito · whatsapp fora da configuracao e recusado · um destinatario fora ja recusa o lote inteiro · e-mail compara sem diferenciar maiusculas … |
| `scripts/db-audit/catalog-from-types.test.mjs` | 7 | catalogoDeTypes le tabelas, views, funcoes e enums do schema public · catalogoDeTypes para no export const Constants (nao reabre Enums) · catalogoDeTypes ignora campos internos (Row/Args/Returns) como objetos · catalogoDeTypes devolve a forma esperada pelo supabase-usage-guard … |
| `scripts/db-audit/psql-safe.test.mjs` | 7 | forwards flags/args to psql without the connection string in argv · propagates psql stdin (heredoc), stdout and stderr, and its exit code · propagates a non-zero psql exit code unchanged · derives PGHOST/PGPORT/PGUSER/PGDATABASE/PGPASSFILE from DESTINO_URL and never leaks DESTINO_URL to the child … |
| `src/__tests__/a11y-estatica.test.ts` | 7 | etapas 129/130/131 - guardas de acessibilidade estatica · nenhum tabIndex positivo em src · nenhum autoFocus em src (etapa 116: foco programatico via useFocusOnMount) · toda <img> tem alt, inclusive multilinha … |
| `src/__tests__/contraste-alto.test.ts` | 7 | alto contraste pedido pelo sistema (etapa 135) · o tema define tokens reforcados para prefers-contrast: more · o modo manual e o pedido do SO usam os mesmos valores (uma verdade so) · claro: %s sobre %s chega a 7:1 … |
| `src/components/map/__tests__/mapA11yNames.test.tsx` | 7 | etapa 82 — aria-label dos controles de mapa vem do i18n · MapHistoryPanel: botão fechar usa map.actions.closeHistory · MapHistoryPanel: em inglês o aria-label muda de idioma · MapHUD: as três ações expõem nome acessível traduzido … |
| `src/hooks/systemHealth.test.ts` | 7 | painel de saude nao mostra numero inventado (M-067) · uptime e conexoes fixas nao existem mais · a disponibilidade exibida vem da metrica real · latencia da funcao continua sendo medicao real … |
| `src/hooks/useSLOMetrics.test.ts` | 7 | latencyBudgetConsumed · saudavel com p95 abaixo do alvo NAO aparece com 0% livre (era o bug) · saudavel com folga real mostra orcamento livre · situacao saudavel deixa orcamento livre … |
| `src/hooks/__tests__/useContractVersionUsageMonthly.test.ts` | 7 | aggregateMonthly — consolidação da série mensal de versões · retorna vazio para entrada vazia · soma múltiplos contratos por mês e versão · ordena os meses cronologicamente (ascendente) … |
| `src/hooks/__tests__/useDashboardStats.test.ts` | 7 | useDashboardStats · deve retornar stats padrão quando supabase retorna zeros · deve calcular onTimeRate corretamente com dados de entrega · deve consultar 7 queries do supabase … |
| `src/hooks/__tests__/useMapProviderPolicy.test.ts` | 7 | allowedProvidersFor · libera tudo quando a política é off (fail-open) · restrito a mapbox mantém raster gratuito e tira Google · restrito a google mantém raster gratuito e tira Mapbox … |
| `src/hooks/__tests__/usePermissions.test.ts` | 7 | usePermissions · deve carregar roles e permissões do usuário · empurra o prazo do papel temporário para a consulta, e não para o JavaScript · deve retornar false para permissões inexistentes … |
| `src/hooks/__tests__/usePredictiveAnalysis.test.ts` | 7 | fetchAnalysisData - motorista parado e desvio (etapa 125) · tolerancia alta no pedido nao marca motorista como parado · delay alto com tolerancia folgada tambem nao marca parado · alerta DRIVER_STOPPED aberto vira motorista parado, com os minutos do alerta … |
| `src/hooks/__tests__/useRiskRules.test.ts` | 7 | useRiskRules · deve buscar e mapear regras de risco · deve retornar lista vazia sem regras · deve propagar erro … |
| `src/lib/__tests__/html.test.ts` | 7 | escapeHtml · escapa as 5 entidades de HTML · escapa cada símbolo individualmente · não altera strings sem caracteres especiais … |
| `supabase/functions/_shared/bitrix24-domain.test.ts` | 7 | normalizarHost aceita host puro e limpa esquema/caminho · normalizarHost rejeita esquema, porta, espaco interno e valores nao-string · secret vence o dominio gravado · dominio envenenado por sufixo e recusado quando o secret define o portal … |
| `supabase/functions/_shared/lalamove-rate-limits.test.ts` | 7 | etapa 205: le o header com sufixo de endpoint (formato real da Lalamove) · etapa 205: uso de 20 de 100 vira 0.94 em fracao (escala do trigger) · etapa 205: reset em milissegundos e aceito · etapa 205: header sem sufixo continua como fallback … |
| `supabase/functions/job-worker/route-fixture-replay.test.ts` | 7 | fixture: 40 pontos com sequencia e tempo crescentes · fixture: distancia total declarada bate com a soma dos segmentos · replay: todo ponto do trajeto esta sobre a propria rota (is_on_route=true) · replay: posicao a 600 m do trajeto conta como fora da rota … |
| `supabase/functions/lalamove-uapi/import-status.test.ts` | 7 | [bulk-import] pedido novo (sem status) aceita o status mapeado da UAPI · [bulk-import] PICKED_UP não regride para ON_GOING vindo da UAPI · [bulk-import] DELIVERING não regride para ASSIGNING_DRIVER · [bulk-import] COMPLETED é terminal: não é sobrescrito … |
| `supabase/functions/send-notification/recipients.test.ts` | 7 | normaliza o formato do trigger e descarta o que não tem canal ou destino · entrada que não é array devolve lista vazia, sem lançar · une pedido + configuração preservando os dois · mesmo destino no pedido e na configuração sai uma vez só … |
| `supabase/functions/simulate-driver-movement/replay.test.ts` | 7 | replay: primeiro passo pula o ponto 0 (posicao inicial) e chega ao 1 · replay: e deterministico — mesma entrada, mesma saida · replay: percorre a fixture inteira e para no ultimo ponto · replay: ETA decresce ao longo do trajeto … |
| `scripts/lib/build-service-worker.test.mjs` | 6 | troca o build id e as listas de hosts · builds diferentes geram sw.js diferentes, senao o navegador nunca atualiza · build id com dois pontos nao quebra o cache name · falha se o sw.js perdeu um placeholder … |
| `src/components/auth/ProtectedRoute.mfaDefault.test.tsx` | 6 | etapa 038: ProtectedRoute exige MFA por padrão · rota que nao declara a flag nao abre para quem parou no primeiro fator · quem ainda nao tem fator cai no cadastro, nao na verificacao · etapa 038: App.tsx nao tem rota sem decisao explicita … |
| `src/components/dashboard/__tests__/OrdersTable.test.tsx` | 6 | OrdersTable - rotulo de status · mostra  · mantem os rotulos que ja existiam · OrdersTable - icone do veiculo … |
| `src/components/lalamove/__tests__/UapiSessionRequired.test.tsx` | 6 | sessão UAPI ausente não vira erro genérico · avisa que falta configuração, com link de configuração e retry · painel do extrato mostra o caminho de configuração em vez do erro cru da edge · painel do extrato mantém o aviso de erro para falhas que não são de sessão … |
| `src/components/lalamove/__tests__/UapiTokenPairForm.test.tsx` | 6 | UapiTokenPairForm (etapa 171) · mantem o envio bloqueado enquanto falta um dos tokens · libera o envio quando os dois tokens estao preenchidos · toggle de visibilidade mostra os dois campos … |
| `src/components/orders/OrderGeoEvents.test.tsx` | 6 | OrderGeoEvents — etapas 62/63 (painel de eventos + reenvio) · estado vazio explica o que aparece ali em vez de sumir · lista evento com rótulo em PT-BR, distância, ETA e status · status sem destinatário é sinalizado na UI (motivo do reenvio) … |
| `src/contracts/formularios.test.ts` | 6 | payloads do formulario de notificacao (etapa 43) · teste de WhatsApp pelo painel passa no contrato · teste de WhatsApp com tipo de alerta escolhido passa no contrato · todos os canais que o hook de teste usa existem no enum do contrato … |
| `src/hooks/__tests__/healthChecks.ociosidade.test.ts` | 6 | checkRealtime · canal aberto mas caído não conta como saudável · nenhum canal inscrito fica degradado · checkCache … |
| `src/hooks/__tests__/rateLimitChart.test.ts` | 6 | etapa 252 — janela real de 24h em buckets horarios · gera 24 buckets, do mais antigo para o mais recente, com hora vazia em zero · soma request_count em vez de contar linhas · descarta linha fora da janela de 24 horas … |
| `src/hooks/__tests__/useErrorLogs.test.ts` | 6 | etapa 250 — saneamento do termo de busca · virgula nao cria uma condicao extra · parenteses de mensagem de erro nao fecham o grupo · mantem termo comum intacto … |
| `src/hooks/__tests__/useGeoAdmin.latency.test.ts` | 6 | aggregateGeoLatency (etapa 80) · agrupa por provedor e função e calcula p50/p95 · separa provedores e funções diferentes · descarta linhas sem duração e operações que não são do geo-gateway … |
| `src/hooks/__tests__/useListaProgressiva.test.ts` | 6 | useListaProgressiva (etapa 90) · renderiza a primeira leva e informa quantos faltam · cresce de passo em passo ate o total e para · lista menor que o passo aparece inteira e sem botao … |
| `src/hooks/__tests__/useMFA.test.ts` | 6 | useMFA - auditoria (etapa 096) · registra a sessao MFA no enrollment apos o verify · registra a sessao MFA no login apos o verify · nao registra nada quando o verify falha … |
| `src/hooks/__tests__/useSidebarCounts.test.ts` | 6 | badgeCount (M-066) · devolve a contagem real quando a consulta deu certo · zero real continua sendo zero, nao vira  · falha na consulta nao vira zero: o badge some … |
| `src/i18n/index.test.ts` | 6 | i18n - <html lang> acompanha o idioma (etapa 119) · reflete o idioma ativo no boot · acompanha cada troca de idioma · i18n - idioma sob demanda (etapa 96) … |
| `src/lib/approach.test.ts` | 6 | validateApproachRadius · aceita vazio como padrao do sistema · aceita valor dentro da faixa · recusa negativo, zero, fora da faixa e decimal … |
| `src/lib/permissionKey.test.ts` | 6 | permissionKey / parsePermissionKey (A-041) · ida e volta preserva o UUID inteiro · UUID nao e truncado no primeiro hifen (o bug) · separa papel e permissao corretamente para todos os papeis … |
| `src/lib/urgency.test.tsx` | 6 | fila de aprovações — escala de urgência única · $minutos min → nível $nivel · limiares são exatamente 5, 15 e 30 minutos · $minutos min: contador e indicador concordam … |
| `src/lib/__tests__/authRedirect.test.ts` | 6 | authRedirect - volta para a tela pedida depois do login (etapa 286) · devolve o pathname guardado pelo AppLayout · sem estado nenhum, cai no painel · pathname vazio ou que nao comeca com barra nao vira destino … |
| `src/lib/__tests__/filterValidSpecialRequests.test.ts` | 6 | filterValidSpecialRequests · remove special request restrito a outra cidade quando o serviço continua válido na nova praça · mantém o special request quando a cidade nova ainda está na lista de restrição · mantém special requests sem restrição de cidade … |
| `src/lib/__tests__/postMessage.test.ts` | 6 | isTrustedBitrix24Origin · aceita a origem da própria página · aceita a origem do Supabase (callback da edge function) · rejeita origem desconhecida (XSS por postMessage) … |
| `src/pages/__tests__/DriversPage.bulk.test.tsx` | 6 | DriversPage — acao em massa · marcar todos seleciona os dois e mostra a barra de acoes · aprovar em massa chama a mutation uma vez por motorista · desfazer devolve cada motorista ao estado anterior (etapa 152) … |
| `supabase/functions/_shared/bitrix24-oauth-state.test.ts` | 6 | state gerado a partir de get_auth_url e aceito no retorno · state assinado com outro segredo e recusado · state adulterado (expira trocado) e recusado · state vencido e recusado mesmo com assinatura valida … |
| `supabase/functions/_shared/cors.test.ts` | 6 | cors: primeira origem permitida recebe eco · cors: SEGUNDA origem permitida também recebe eco (antes quebrava) · cors: origem desconhecida não recebe header e não cai em * · cors: Vary: Origin entra mesmo quando a origem é recusada … |
| `supabase/functions/evaluate-driver/risk.test.ts` | 6 | [risk 091] motorista limpo tem score zero e LOW · [risk 091] mais fatores de risco nunca baixam o score (divisor constante) · [risk 091] os pesos somam 1 e o score fica em 0-10 · [risk 091] criterio de bloqueio: acumulo de risco vira CRITICAL … |
| `supabase/functions/geo-gateway/failover.test.ts` | 6 | primário OK: nenhum fallback é consultado e o provedor é o primário · primário 5xx → fallback responde em UMA chamada e o header aponta o fallback · primário 5xx sem alternativo usável → erro ORIGINAL sobe · entrada inválida NÃO troca de provedor (a falha se repetiria no outro) … |
| `supabase/functions/geo-gateway/metering.test.ts` | 6 | resolveTtl sem config usa o TTL de codigo · geocode Mapbox temporario nunca cacheia (termos Mapbox) · config.retention reduz o TTL de codigo · config.retention nao aumenta o TTL acima do padrao … |
| `supabase/functions/lalamove-api/signature.test.ts` | 6 | [HMAC API] string canônica tem os 4 campos e o \\r\\n\\r\\n literal · [HMAC API] GET/DELETE vão com corpo vazio, mas o \\r\\n\\r\\n permanece · [HMAC API] corpo é serializado igual ao que vai no fio (sem espaço) · [HMAC API] assinatura bate com implementação de referência … |
| `supabase/functions/lalamove-token-refresh/uapi-direct.test.ts` | 6 | [uapi-direct] URL pede refresh_token com cara de portal · [uapi-direct] corpo leva token e refresh_token em args · [uapi-direct] ret=0 devolve o novo par · [uapi-direct] sem refresh_token novo, mantem o atual … |
| `supabase/functions/lalamove-uapi/session-health.test.ts` | 6 | token expirado mas verificado agora continua ativo · sem verificação recente fica inativo · sem last_refreshed_at cai para token_obtained_at · sessão vazia não é ativa nem renovável … |
| `supabase/functions/new-device-alert/authorize.test.ts` | 6 | usuario do JWT igual ao do corpo passa · userId de outra pessoa e 403 (nao grava device/auditoria no nome de B) · e-mail diferente do JWT e 403 (nao manda alerta para terceiro) · comparacao de e-mail ignora maiusculas … |
| `supabase/functions/send-notification/sms-dispatch.test.ts` | 6 | buildSmsBody junta titulo, mensagem e pedido sem partes vazias · sem provedor configurado devolve erro explicito e nao envia · dispatchSms repassa o texto montado e a referencia do pedido · dispatchSms propaga a falha do provedor com o texto que tentou … |
| `supabase/functions/telemetry-csp-report/report.test.ts` | 6 | formato legado: extrai diretiva, host bloqueado e caminho · Reporting API: aceita lista e ignora outros tipos de relatório · payload inválido não gera violação nem exceção · documents e blocked sem host são normalizados sem vazar URL completa … |
| `src/components/map/hooks/__tests__/useMapAlerts.test.ts` | 5 | useMapAlerts · detecta fora de rota via is_on_route=false · registra timestamp de parada e o preserva enquanto continua parado · calcula tendência de ETA (improving / worsening / stable) … |
| `src/components/ui/__tests__/button-aschild.test.tsx` | 5 | Button asChild · mantém as classes do filho junto das do Button · executa o handler do Button e o do filho · entrega o ref no elemento renderizado, não no Slot … |
| `src/components/ui/__tests__/icon-button.test.tsx` | 5 | IconButton · usa o label como nome acessivel do botao · repassa onClick ao botao · mostra o tooltip com o label ao focar, sem depender de TooltipProvider externo … |
| `src/hooks/jobQueueButtons.test.ts` | 5 | Fila de Jobs nao confirma acao que nao aconteceu (M-085) · nao existe mais botao de deletar que nao apaga nada · o botao do topo recarrega, nao  · o retry real continua existindo … |
| `src/hooks/useCacheViews.test.ts` | 5 | toCacheViews · mantem as views com falha na lista, para o operador ver e poder atualizar · mantem a view que nunca foi atualizada · marca desatualizada quando is_stale, mesmo com status success … |
| `src/hooks/usePermissions.gate-error.test.ts` | 5 | usePermissions — resiliencia da query que sustenta o gate de acesso · a query de papeis tenta mais de uma vez antes de desistir · o hook expoe o erro da query de papeis para o gate diferenciar de negacao · o refetch manual inclui a query de papeis … |
| `src/hooks/__tests__/normalizeStoppedPair.test.ts` | 5 | normalizeStoppedPair (etapa 265) · empurra o critico para acima do aviso quando o aviso sobe · mantem o critico quando o aviso continua abaixo dele · puxa o aviso para baixo do critico quando o critico desce … |
| `src/hooks/__tests__/useAdvancedReports.paginacao.test.ts` | 5 | fetchPeriodRange (etapa 217) · busca os 1500 registros do periodo, nao so a primeira pagina de 1000 · para na primeira pagina quando o periodo cabe nela · ordena por created_at e desempata por id, para a fatia nao mudar entre recargas … |
| `src/hooks/__tests__/useAuth.cache.test.tsx` | 5 | useAuth — troca de usuário limpa o cache · SIGNED_OUT limpa o cache mesmo sem clicar em Sair · login de OUTRO usuário não herda o cache do anterior · TOKEN_REFRESHED do mesmo usuário NÃO zera o cache … |
| `src/lib/alertRuleChannel.test.ts` | 5 | pickAlertRuleRows · devolve uma linha por tipo · a linha do canal da regra vence as outras, na ordem que vierem · sem linha do canal da regra, a primeira em ordem de canal representa o tipo … |
| `src/lib/html.test.ts` | 5 | escape de HTML (etapa 183) · neutraliza as 5 entidades que quebram a marcacao · escapa o & antes dos demais, sem duplo escape · openExternal (etapa 183) … |
| `src/lib/__tests__/statusPalette.test.ts` | 5 | statusColorCss · emite hsl legado com vírgulas para o Mapbox · não emite var() — o Mapbox não resolve variáveis CSS · aplica alfa com hsla … |
| `src/pages/geo-ip-aviso.test.ts` | 5 | telas de IP/geobloqueio nao prometem protecao inexistente · GeoBlockingPage avisa que a lista ainda nao e aplicada · GeoBlockingPage nao afirma bloqueio automatico global · IPWhitelistPage nao afirma que os IPs listados tem acesso permitido … |
| `supabase/functions/_shared/error-boundary-lalamove.test.ts` | 5 | lalamove-api: corpo fora do formato documentado vira rotulo por status · lalamove-api: formato {errors:[...]} continua produzindo a mensagem util · lalamove-api: o texto cru continua indo para o log · gateway: excecao nao prevista nao devolve err.message … |
| `supabase/functions/_shared/http.test.ts` | 5 | http: postRaw aborta quando o provedor nao responde · http: postJson aborta quando o provedor nao responde · http: postRaw preserva headers do chamador e nao inventa Content-Type · http: postJson injeta Content-Type application/json … |
| `supabase/functions/_shared/channels/whatsapp-test.test.ts` | 5 | teste whatsapp: usa Zapp quando ZAPP_API_URL/KEY existem · teste whatsapp: cai no Evolution quando so ele tem secrets · teste whatsapp: sem secrets devolve null e mensagem de configuracao · teste whatsapp: 401 do Evolution vira provider_rejected/give_up … |
| `supabase/functions/check-driver-alerts/thresholds.test.ts` | 5 | sem nada configurado usa os padroes de fabrica · os minutos configurados na tela valem quando o pedido nao tem ajuste · o ajuste do pedido vence a configuracao da tela · critico configurado abaixo do aviso e respeitado (o dono mandou) … |
| `supabase/functions/check-external-api/classify.test.ts` | 5 | 2xx e ok · credencial recusada vira degraded com o codigo na mensagem · 429 e quota, nao queda · 5xx e down … |
| `supabase/functions/geo-gateway/rate-limit.test.ts` | 5 | service_role nao tem sub: vira null (sem balde por usuario) · usuario comum usa o sub; sem sub cai em anon · chamada interna nao consume o balde mesmo passando de 20 rotas · a mesma chamada interna nao bloqueia o usuario real no mesmo minuto … |
| `supabase/functions/job-worker/notification-bridge.test.ts` | 5 | M4: chegada na coleta avisa o motorista · M4: sem motorista nao ha aviso · M4: sem pedido nao ha aviso · M4: evento que fala com o contato da coleta nao vira aviso ao motorista … |
| `supabase/functions/lalamove-api/cancel-204.test.ts` | 5 | runtime: 204 com corpo lanca (a causa raiz continua valendo) · borda: 204 do upstream vira 200 com o corpo JSON intacto · borda: erro real (404/422/500) nao e mascarado · index.ts: a normalizacao do 204 continua na borda e nao foi removida … |
| `supabase/functions/lalamove-uapi/statement-history.test.ts` | 5 | pagina anterior incompleta prova o fim do historico · pagina anterior cheia nao prova nada · sem pagina anterior no snapshot nao ha prova · pagina vazia mantem o formato da UAPI … |
| `src/__tests__/a11y-landmarks.test.ts` | 4 | skip-link e landmarks (etapa 126) · existe skip-link apontando para o conteudo principal · o conteudo principal tem landmark com id alvo do skip-link · toda navegacao tem nome acessivel distinto |
| `src/__tests__/etapa-104-dialogs-sob-demanda.test.ts` | 4 | OrdersPage — dialogs grandes sob demanda · importa os dois dialogs com lazy() · so monta cada dialog depois da primeira abertura · Suspense mostra o skeleton do dialog em vez de tela vazia |
| `src/__tests__/queryKeysCentralizadas.test.ts` | 4 | Etapa 174 - chaves de query centralizadas · nenhuma chave de primeiro nivel e escrita como literal · a factory devolve o mesmo array que o literal antigo devolvia · cada chave e unica (duas entradas com o mesmo valor invalidariam a tela errada) |
| `src/components/ErrorBoundary.rota.test.tsx` | 4 | Etapa 175 - ErrorBoundary por rota · mostra o cartao da rota, nao a tela cheia da app · sem scope mantem o fallback de tela cheia (boundary raiz) · a rota protegida por boundary volta a renderizar quando o erro e corrigido |
| `src/components/dashboard/__tests__/CardBoundary.test.tsx` | 4 | etapa 103 — painel isolado · erro em um painel mantém os vizinhos na tela · nomeia o painel que falhou e oferece nova tentativa · nova tentativa remonta o painel e ele volta a renderizar |
| `src/components/lalamove/__tests__/UapiOrderHistoryPanel.test.tsx` | 4 | etapa 212: comprovante abre mesmo quando o popup atrasado seria bloqueado · abre a aba no clique e navega para o comprovante depois do await · quando o navegador bloqueia a aba, oferece o link no toast · falha ao obter o comprovante fecha a aba vazia e avisa |
| `src/components/layout/__tests__/Header.split.test.tsx` | 4 | Header — etapa 108 (quebra em HeaderSearch / HeaderNotifications / HeaderUser) · mantem a busca global acessivel e despacha o atalho Ctrl/Cmd+K · atualizar os alertas re-renderiza o sino sem tocar no bloco do usuario · helpers do cabecalho seguem puros |
| `src/components/layout/__tests__/etapa-108-header-dividido.test.tsx` | 4 | Header dividido (etapa 108) · o Header nao consome mais alerts nem sessao - so compoe os irmaos · cada pedaco consome o hook que provoca o re-render · a barra continua mostrando titulo, sino com a contagem e o usuario |
| `src/components/map/__tests__/StaticMapImage.test.tsx` | 4 | StaticMapImage · mostra placeholder enquanto o provedor gera a imagem · declara o bitmap como 2x e reserva o espaço pelo aspect-ratio · some o placeholder quando a imagem carrega |
| `src/components/orders/orderDetail/__tests__/OrderActions.invalidacao.test.ts` | 4 | etapa 78 — mutations de pedido invalidam as queries certas · toda mutation de sucesso invalida o pedido (lista, detalhe, historico) · usa a funcao unica em vez de repetir chaves dentro de cada onSuccess · recebe o orderId das variaveis da mutation, nao do estado do modal |
| `src/components/ui/__tests__/floating-action-button.a11y.test.tsx` | 4 | FloatingActionButton - semantica de menu (etapa 122) · o gatilho anuncia a acao correta e o estado do menu · as acoes ficam dentro de um menu com itens nomeados · Esc fecha o menu |
| `src/components/ui/__tests__/page-loader.test.tsx` | 4 | loaders anunciados (etapa 128) · PageLoader expoe a area de status com a mensagem padrao · PageLoader usa a mensagem recebida · InlineLoader anuncia carregamento mesmo sem texto visivel |
| `src/hooks/useNotificationHistory.test.ts` | 4 | historico de notificacoes lendo o ledger (etapa 138) · mapeia a linha de notification_messages para a timeline · linha sem telefone, alerta ou tentativa continua renderizavel · soma ledger e legado no mesmo criterio dos cards |
| `src/hooks/__tests__/driverFiltersUrl.test.ts` | 4 | filtros de motorista na URL · filtros padrao geram URL vazia e voltam padrao · ida e volta preserva todos os campos · descarta valor invalido sem quebrar a tela |
| `src/hooks/__tests__/ratingAusente.test.ts` | 4 | etapa 269 — nota de motorista ausente é null nas duas telas · Relatórios não inventa 5 para quem não foi avaliado nem engole nota 0 · Analytics não inventa 0 para quem não foi avaliado nem engole nota 0 · as duas telas mostram  |
| `src/hooks/__tests__/useCachedStats.janela.test.ts` | 4 | etapa 249 — recorte por data em vez de por quantidade · descarta linha antiga mesmo quando cabe nas 7 mais recentes · inclui o dia de hoje e os seis anteriores · lista vazia devolve vazio |
| `src/hooks/__tests__/useFeatureFlags.test.ts` | 4 | useFeatureFlag · expõe isEnabled=true quando a flag existe e está habilitada · expõe isEnabled=false quando a flag existe mas está desligada · cai para false quando a flag não existe (kill-switch seguro) |
| `src/hooks/__tests__/useGeoAdmin.rotate.test.ts` | 4 | useRotateMapboxToken (etapa 281) · chama geo-admin com a acao e devolve o resultado · transforma erro de negocio do corpo em excecao · propaga falha de transporte |
| `src/hooks/__tests__/useIncidents.test.ts` | 4 | useIncidents · deve buscar e mapear incidentes corretamente · deve lidar com erro na busca · deve retornar lista vazia quando sem dados |
| `src/hooks/__tests__/useLalamoveQuota.test.ts` | 4 | useLalamoveQuota · usa o count do banco quando a amostra de 2000 linhas é menor que a janela · não sinaliza truncamento quando a amostra cobre a janela · converte usage_ratio de fracao 0-1 para percentual (etapa 095) |
| `src/hooks/__tests__/useMapbox.staticImage.cache.test.tsx` | 4 | useMapboxStaticImage — cache do preview · mesmos parâmetros: a segunda vez não chama o gateway · parâmetros diferentes: cada imagem é pedida uma vez · devolve o bitmap e as dimensões para o componente |
| `src/hooks/__tests__/useRateLimiting.test.ts` | 4 | useRateLimiting · deve calcular estatísticas básicas corretamente · deve simular stress com 780 cenários agregados sem quebrar · deve executar blockIP com sucesso |
| `src/lib/bitrix-config.test.ts` | 4 | isBitrixConfigured · libera o cadastro externo por padrão (nunca houve tela para gravar a flag) · respeita o desligamento explícito · volta a liberar quando religado |
| `src/pages/NotificationHistoryPage.geo.test.tsx` | 4 | NotificationHistoryPage — avisos geo pendentes (etapa 73) · mostra evento deferred com rótulo em PT-BR, distância e ETA · mostra no_recipient e failed como casos que exigem ação · não renderiza o card quando não há evento pendente |
| `src/pages/__tests__/AlertsPage.estados.test.tsx` | 4 | AlertsPage — estados de carga (etapa 184) · mostra o indicador de carga · mostra o erro com opcao de recarregar · mostra o vazio quando nao ha alerta |
| `src/pages/__tests__/ApprovalsPage.estados.test.tsx` | 4 | ApprovalsPage — estados de carga (etapa 184) · mostra  · mostra erro quando a consulta falha · mostra o vazio quando nao ha pendencia |
| `src/pages/__tests__/OrdersPage.estados.test.tsx` | 4 | OrdersPage — estados de carga (etapa 184) · mostra o esqueleto enquanto carrega · mostra  · mostra o estado vazio quando nao ha pedido |
| `src/pages/__tests__/ResetPasswordPage.gate.test.tsx` | 4 | ResetPasswordPage - gate de sessao (etapa 195) · sessao comum logada NAO libera o formulario · PASSWORD_RECOVERY libera o formulario · link com type=recovery no hash libera mesmo antes do evento chegar |
| `src/pages/ip-whitelist/__tests__/IPWhitelistDialogs.test.tsx` | 4 | AddEditIPDialog - erro ligado ao campo (etapas 114/132) · campo de IP e encontrado pelo rotulo · erro de IP vira aria-invalid + aria-describedby · campos sem erro continuam validos e com a dica visivel |
| `src/pages/reports/useReportData.avgTime.test.ts` | 4 | etapa 251 — tempo medio por dia · preenche avgTime do dia com a media dos pedidos daquele dia · ignora pedido sem duracao mensuravel em vez de contar como zero · dia sem nenhuma entrega mensuravel continua 0 (sem dado) |
| `supabase/functions/_shared/approachRange.test.ts` | 4 | aceita raio e ETA dentro da faixa · recusa raio fora da faixa · recusa ETA fora da faixa · metadata sem os campos continua valido |
| `supabase/functions/_shared/escalationDedup.test.ts` | 4 | etapa 237: duas configuracoes do mesmo tipo produzem 1 escalonamento · etapa 237: mantem a primeira ocorrencia, preservando a ordem do banco · etapa 237: lista ja unica passa intacta · etapa 237: lista vazia nao quebra |
| `supabase/functions/_shared/httpTimeout.test.ts` | 4 | comPrazo aborta o fetch que nunca responde · comPrazo deixa passar a resposta normal · comPrazo respeita o signal do chamador · ehTimeout nao confunde erro de rede com prazo |
| `supabase/functions/_shared/vehicleType.test.ts` | 4 | catalogo: os 14 serviceTypes do CHECK sao aceitos · todo serviceType do catalogo vira um valor valido do enum · LALAGO (padrao da tela) nao derruba mais o insert · tipo desconhecido nao vaza para o enum nem para o CHECK |
| `supabase/functions/_shared/messaging/__tests__/rateLimitRecipientFilter.test.ts` | 4 | filtro cobre o E.164 indexado e o formato antigo por sufixo · sem telefone normalizavel o filtro e so o sufixo · sete envios na janela bloqueiam o motorista · envios fora da janela de 10 min nao contam |
| `supabase/functions/check-driver-alerts/supplierNoticeDedup.test.ts` | 4 | dois ciclos dentro da mesma hora usam a mesma chave · hora seguinte reabre o aviso (fornecedor e avisado de novo no atraso) · pedidos diferentes nao se silenciam entre si · a chave e por pedido, nunca global |
| `supabase/functions/job-worker/geo-freshness.test.ts` | 4 | posicao dentro da janela nao bloqueia rota/ETA · posicao velha e barrada com o motivo e a idade · tracking orfao (GPS de meses atras) nunca recalcula · sem data de atualizacao tambem bloqueia |
| `supabase/functions/lalamove-api/priority-fee.test.ts` | 4 | 073: a chamada a addPriorityFee vem antes de qualquer escrita local · 073: recusa da Lalamove interrompe o case antes das escritas · 073: a recusa e registrada no log, nao silenciada · 073: as regras vizinhas continuam intactas (teto de R$500 e monotonicidade) |
| `supabase/functions/lalamove-token-refresh/session-renewal.test.ts` | 4 | refresh_token no tamanho mínimo é utilizável · refresh_token abaixo do mínimo não é utilizável · refresh_token vazio, nulo ou ausente não é utilizável · espaços nas pontas não contam como tamanho |
| `supabase/functions/login-guard/request.test.ts` | 4 | clientIp pega o primeiro endereço da cadeia do proxy · clientIp devolve null sem header, em vez de inventar origem · clientIp descarta header absurdo (tamanho de injeção) · clientUserAgent corta em 400 caracteres e trata vazio como null |
| `supabase/functions/simulate-driver-movement/gate-simulacao.test.ts` | 4 | edge: o 403 de ambiente traz o codigo SIMULATION_DISABLED · edge: o 403 de papel continua sem codigo (mensagem de permissao) · app: 403 de ambiente e 403 de papel dao mensagens diferentes · app: o botao Simular so aparece quando a simulacao pode funcionar |
| `scripts/db-audit/diff.test.mjs` | 3 | aceita estruturas identicas de bancos com identidades diferentes · retorna 1 e identifica objeto divergente · retorna 2 para manifesto invalido |
| `src/__tests__/appRoutesSuspense.test.ts` | 3 | App.tsx — toda rota lazy tem Suspense (M-101) · a rota catch-all envolve NotFound no SuspenseWrapper · nenhuma rota do arquivo monta um componente lazy sem SuspenseWrapper |
| `src/__tests__/contraste-tokens.test.ts` | 3 | contraste AA no tema %s (etapa 121) · todo par de texto declarado no tema existe · %s sobre %s chega a 4.5:1 |
| `src/components/layout/__tests__/MobileBottomNav.rbac.test.tsx` | 3 | MobileBottomNav — RBAC (etapa 258) · viewer não vê Aprovações, Pedidos nem atalhos restritos · manager vê Aprovações e os itens de gestão |
| `src/components/map/__tests__/mapLoadBilling.test.tsx` | 3 | GoogleMapsCanvas — contagem de map load (etapa 80) · cobra o load no provedor google, não no mapbox · não cobra load quando o mapa não chega a ser instanciado |
| `src/components/map/hooks/__tests__/parseExpectedRoute.test.ts` | 3 | parseExpectedRoute · aceita array de {lat,lng} com 2+ pontos · devolve null para valores que não são polyline válida |
| `src/components/orders/OrderDetailModal.stops-error.test.ts` | 3 | OrderDetailModal — consulta de paradas propaga a falha · a queryFn de paradas lanca o erro do supabase · o aviso de erro cobre as secoes de codigos e de POD/POP |
| `src/components/orders/StatusTimeline.test.tsx` | 3 | StatusTimeline — falha de leitura nao vira  · lista vazia de verdade mostra o estado vazio · erro de leitura aparece como erro e nao como lista vazia |
| `src/components/orders/__tests__/CepQuickFill.onResolved.test.tsx` | 3 | CepQuickFill onResolved (etapa 239) · dispara onResolved ao localizar o CEP para o formulario poder limpar a coordenada antiga · dispara onResolved de novo ao digitar o numero depois do CEP |
| `src/components/ui/__tests__/alert-dialog-focus.test.tsx` | 3 | etapa 127 — foco depois de excluir o item que abriu o dialogo · quando o gatilho some, o foco vai para o titulo da pagina · com o gatilho presente o foco volta para ele (comportamento do Radix preservado) |
| `src/components/ui/__tests__/command-dialog-title.test.tsx` | 3 | etapa 127 — CommandDialog tem titulo e descricao acessiveis · o dialogo da paleta expoe nome vindo do DialogTitle oculto · aceita titulo proprio e mantem a descricao |
| `src/contracts/fixtures.test.ts` | 3 | contratos front ↔ edge (etapa 187) · o registro do front nao ficou para tras do Deno · todo contrato do registro tem fixture |
| `src/hooks/__tests__/useActiveAlertsAssinatura.test.ts` | 3 | useActiveAlerts — assinatura em tempo real · ler alertas nao assina o canal (senao desmontar a tela mata o tempo real das outras) · a assinatura dedicada e quem chama o canal, respeitando o enabled |
| `src/hooks/__tests__/useAlertGrouping.test.ts` | 3 | mapas de alerta · todo tipo do banco tem rótulo e ícone · cobre os tipos que já existem em produção |
| `src/hooks/__tests__/useCommandPaletteSearch.papel.test.tsx` | 3 | useCommandPaletteSearch — recorte por papel (etapa 256) · viewer não recebe atalhos de admin na paleta · admin continua recebendo tudo |
| `src/hooks/__tests__/useCronJobsHealth.test.ts` | 3 | useCronJobsHealth · deve retornar a saúde dos jobs de cron · deve propagar erro quando a RPC falha (ex.: sem permissão de admin) |
| `src/hooks/__tests__/useDrivers.test.ts` | 3 | useDrivers · deve buscar e mapear motoristas corretamente · deve lidar com erro do supabase |
| `src/hooks/__tests__/useRecentOrders.export.test.ts` | 3 | fetchAllOrders (etapa 193) · aplica os filtros de status e busca, e mapeia o pedido · quando ALL e sem busca nao filtra |
| `src/hooks/__tests__/useUAPI.wallet.test.ts` | 3 | saldo da UAPI (etapa 208) · existe uma única implementação de useWalletBalance · a tela lê o campo que o hook único devolve |
| `src/lib/riskLevel.test.ts` | 3 | riskLevelFromScore · usa os cortes do documento de regras: 2,5 / 5 / 7,5 · classifica a mesma nota sempre na mesma faixa |
| `src/lib/__tests__/sidebarRoutes.test.ts` | 3 | menu do sidebar × rotas do App (etapa 49) · todo item de menu aponta para uma rota existente no App · itens de menu não exibem link para rota que exige papel maior (sem /unauthorized) |
| `src/pages/__tests__/AuthPage.campos.test.tsx` | 3 | AuthPage - erros ligados ao campo (etapa 132) · campo de email marcado como invalido mostra o erro e explica pelo aria-describedby · ao corrigir o campo o erro e limpo junto com o aria-invalid |
| `src/pages/__tests__/DashboardRedesigned.estados.test.tsx` | 3 | DashboardRedesigned — estados de carga (etapa 184) · mostra o esqueleto enquanto qualquer consulta carrega · avisa qual area ficou sem dado quando uma consulta falha |
| `src/pages/__tests__/PerformanceDashboardPage.score.test.tsx` | 3 | PerformanceDashboardPage — estado sem métricas · sem métricas não mostra nota zero nem  · com métricas coletadas mostra o score calculado |
| `src/pages/__tests__/RolesPage.permissions.test.tsx` | 3 | RolesPage - aba Permissoes por papel (etapa 285) · Visualizador nao aparece com permissao de excluir concedida · Administrador aparece com as duas concedidas |
| `src/types/__tests__/tiposUnicos.test.ts` | 3 | Etapa 176 - tipos unicos por entidade · %s existe em um unico arquivo · os enums de dominio sao derivados do schema gerado, nao de listas manuais |
| `supabase/functions/_shared/alert-rule.test.ts` | 3 | uma linha por tipo · a linha do canal da regra vence, em qualquer ordem · sem a linha da regra, a primeira em ordem de canal representa o tipo |
| `supabase/functions/_shared/geo-precision.test.ts` | 3 | precisionFromAccuracy: mapeia o vocabulário do Geocoding v6 · precisionFromAccuracy: ausente ou fora do vocabulário nunca vira exact · ACCURACY_TO_PRECISION: cobre exatamente as 7 chaves do provedor |
| `supabase/functions/check-external-api/cache.test.ts` | 3 | chama uma vez dentro do TTL · TTL vencido volta a chamar · chaves diferentes nao se misturam |
| `supabase/functions/geo-gateway/budget-error.test.ts` | 3 | orçamento bloqueado sem fallback lança ResolveError 429 · o código do erro de orçamento é GEO_BUDGET_EXCEEDED, não RATE_LIMITED · job-worker trata GEO_BUDGET_EXCEEDED como skip, não como falha retentável |
| `supabase/functions/geo-gateway/cache-headers.test.ts` | 3 | static responde com Cache-Control igual ao TTL do cache · resposta privada: mapa do tenant nao vai para CDN compartilhado · funcao sem TTL nao recebe Cache-Control |
| `supabase/functions/geo-gateway/polyline.test.ts` | 3 | polyline: exemplo oficial do Google (precisão 5) · polyline6: ida e volta preserva 6 casas · simplify: remove pontos colineares, mantém extremos e curvas |
| `supabase/functions/send-notification/phone-normalization.test.ts` | 3 | telefone da configuracao ganha DDI 55 e perde a mascara · telefone que ja vem pontual nao e alterado · numero inutilizavel e rejeitado para cair no log, nao no provedor |
| `scripts/db-audit/select-star.test.mjs` | 2 | nenhum select( · o detector pega select( |
| `src/__tests__/perf-img-lazy.test.ts` | 2 | imagens com dimensoes e carregamento explicito (etapa 502) · todas as <img> declaram width, height, loading e decoding |
| `src/components/map/__tests__/LiveMap.test.tsx` | 2 | LiveMap ÃƒÂ¢Ã¢â€šÂ¬Ã¢â‚¬Â troca de estilo sem recriar o mapa (etapa 227) · aplica setStyle na mesma instancia e nao conta um map load novo |
| `src/hooks/__tests__/realtimeChannels.test.ts` | 2 | canais realtime · dois consumidores do mesmo hook nao reutilizam o canal ja subscrito |
| `src/lib/__tests__/realtimeTopic.test.ts` | 2 | uniqueTopic · nao repete o topic entre duas montagens |
| … +9 linhas — lista completa em `context.json` | | |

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
| `invoke(` | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| `notifyDeliveryContact` | `src/contracts/schemas.generated.ts` |
| `sendNotification` | `src/contracts/schemas.generated.ts` |
| `invoke(` | `src/hooks/healthChecks.ts` |
| `.add('keyboard-user'` | `src/hooks/useAccessibility.tsx` |
| `.add('mouse-user'` | `src/hooks/useAccessibility.tsx` |
| `notifying` | `src/hooks/useActiveAlerts.ts` |
| `notify_bitrix24_task` | `src/hooks/useAlertConfigurations.ts` |
| `notify_email` | `src/hooks/useAlertConfigurations.ts` |
| `notify_n8n_webhook` | `src/hooks/useAlertConfigurations.ts` |
| `notify_slack` | `src/hooks/useAlertConfigurations.ts` |
| `notify_sms` | `src/hooks/useAlertConfigurations.ts` |
| `notify_whatsapp` | `src/hooks/useAlertConfigurations.ts` |
| `notify_bitrix24_task` | `src/hooks/useAlertSettings.ts` |
| `notify_email` | `src/hooks/useAlertSettings.ts` |
| `notify_n8n_webhook` | `src/hooks/useAlertSettings.ts` |
| `notify_slack` | `src/hooks/useAlertSettings.ts` |
| `notify_sms` | `src/hooks/useAlertSettings.ts` |
| `notify_whatsapp` | `src/hooks/useAlertSettings.ts` |
| `invoke(` | `src/hooks/useBitrix24.ts` |
| `invoke(` | `src/hooks/useDeviceDetection.ts` |
| `invoke(` | `src/hooks/useDriverEvaluations.ts` |
| `invoke(` | `src/hooks/useEvaluateDriver.ts` |
| `invoke(` | `src/hooks/useExternalData.ts` |
| `invoke(` | `src/hooks/useGeoAdmin.ts` |
| `notify_delivery_contact` | `src/hooks/useGeoAdmin.ts` |
| `invoke(` | `src/hooks/useGeoSearch.ts` |
| `invoke(` | `src/hooks/useIncidents.ts` |
| `notify_lalamove_quota_low` | `src/hooks/useLalamoveQuota.ts` |
| `invoke(` | `src/hooks/useLalamoveUapi.ts` |
| `invoke(` | `src/hooks/useLoginLockout.ts` |
| `invoke(` | `src/hooks/useMFA.ts` |
| `invoke(` | `src/hooks/useMessaging.ts` |
| `invoke(` | `src/hooks/useRegionResolver.ts` |
| `invoke(` | `src/hooks/useSystemHealth.ts` |
| `invoke(` | `src/hooks/useTestNotification.ts` |
| `.add('dark'` | `src/hooks/useTheme.ts` |
| `.add('theme-transition'` | `src/hooks/useTheme.ts` |
| `invoke(` | `src/hooks/useWebAuthn.ts` |
| `notify_bitrix24_task` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_email` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_n8n_webhook` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_slack` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_sms` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_whatsapp` | `src/integrations/supabase/types/alerts.tables.ts` |
| `notify_delivery_contact` | `src/integrations/supabase/types/geo.tables.ts` |
| `notify_delivery_contact` | `src/integrations/supabase/types/lalamove_pedido.tables.ts` |
| `invoke(` | `src/lib/geo-gateway.ts` |
| `invoke(` | `src/lib/lalamove-api.ts` |
| `notify_bitrix24_task` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_email` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_n8n_webhook` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_slack` | `src/pages/AlertConfigurationsPage.tsx` |
| `notify_whatsapp` | `src/pages/AlertConfigurationsPage.tsx` |
| `invoke(` | `src/pages/Bitrix24Page.tsx` |
| `invoke(` | `src/pages/LiveMapPage.tsx` |
| `notify` | `src/pages/MapsSettingsPage.tsx` |
| `notify_delivery_contact` | `src/pages/MapsSettingsPage.tsx` |
| `notify_bitrix24_task` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_email` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_n8n_webhook` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_slack` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_whatsapp` | `src/pages/alert-configurations/AlertConfigCard.tsx` |
| `notify_delivery_contact` | `src/pages/mapsSettings/useMapsSettingsController.ts` |
| `notifyDeliveryContact` | `supabase/functions/_shared/schemas.ts` |
| `sendNotification` | `supabase/functions/_shared/schemas.ts` |
| `notify` | `supabase/functions/_shared/messaging/dispatch.ts` |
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
| `notifyDeliveryContact` | `supabase/functions/lalamove-api/index.ts` |
| `notify_delivery_contact` | `supabase/functions/lalamove-api/index.ts` |
| `notify` | `supabase/functions/lalamove-webhook/index.ts` |
| `notifyDriver` | `supabase/functions/lalamove-webhook/index.ts` |
| `notifyDriverEvent` | `supabase/functions/lalamove-webhook/index.ts` |
| `notifyError` | `supabase/functions/lalamove-webhook/index.ts` |
| `notify_webhook_security_event` | `supabase/functions/lalamove-webhook/index.ts` |
| `sendNotification` | `supabase/functions/lalamove-webhook/index.ts` |
| `notify_webhook_security_event` | `supabase/functions/lalamove-webhook/signatureAggregate.ts` |
| `resend.emails.send` | `supabase/functions/new-device-alert/index.ts` |
| `notify_bitrix24_task` | `supabase/functions/send-notification/fallback-channels.ts` |
| `invoke(` | `supabase/functions/send-notification/index.ts` |
| `notifyFieldByChannel` | `supabase/functions/send-notification/index.ts` |
| `notify_bitrix24_task` | `supabase/functions/send-notification/index.ts` |
| `notify_email` | `supabase/functions/send-notification/index.ts` |
| `notify_n8n_webhook` | `supabase/functions/send-notification/index.ts` |
| `notify_slack` | `supabase/functions/send-notification/index.ts` |
| `notify_sms` | `supabase/functions/send-notification/index.ts` |
| `notify_whatsapp` | `supabase/functions/send-notification/index.ts` |
| `notifying` | `supabase/functions/send-notification/index.ts` |
| `sendEmail` | `supabase/functions/send-notification/index.ts` |
| `sendSms` | `supabase/functions/send-notification/index.ts` |
| `sendWhatsApp` | `supabase/functions/send-notification/index.ts` |
| `invoke(` | `supabase/functions/send-notification/static-map.ts` |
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

## N. Regras citadas em comentários do código

| Comentário | Arquivo |
|---|---|
| failures that must never break the UI flow. | `eslint.config.js` |
| silencia em producao e manda o erro para `errorMonitoring`. Em `warn` a regra | `eslint.config.js` |
| Etapa 164: a regra de `any` vale para o codigo do app (`src`, `e2e`), nao | `eslint.config.js` |
| banco. Com a regra ligada aqui, o job do CI quebrava em 27 linhas. | `eslint.config.js` |
| Specs em quarentena (com prazo e issue) não rodam; ver e2e/quarantine.js. | `playwright.config.ts` |
| Background sync is best-effort; failures must not surface as console noise. | `public/sw.js` |
| Dashboard (item 51 — papel mínimo viewer) */} | `src/App.tsx` |
| * Gráfico de tendência de longo prazo (série mensal agregada) da proporção de | `src/components/admin/telemetry/ContractVersionMonthlyTrend.tsx` |
| Tendência de longo prazo (série mensal consolidada) */} | `src/components/admin/telemetry/ContractVersionUsagePanel.tsx` |
| "urgente" no indicador, ela não pode continuar parecendo "atenção" aqui. | `src/components/approvals/WaitingTimeCounter.tsx` |
| Check permission | `src/components/auth/PermissionGate.tsx` |
| normalmente; so 18 das 49 rotas tinham a flag. Quem deve ficar sem declara | `src/components/auth/ProtectedRoute.tsx` |
| MFA required but no verified factor -> must enroll first | `src/components/auth/ProtectedRoute.tsx` |
| MFA required but not verified | `src/components/auth/ProtectedRoute.tsx` |
| Permission check | `src/components/auth/ProtectedRoute.tsx` |
| * Erro de validacao do access token, ligado ao campo (etapa 132). */ | `src/components/lalamove/UapiTokenPairForm.tsx` |
| * Erro de validacao do refresh token, ligado ao campo (etapa 132). */ | `src/components/lalamove/UapiTokenPairForm.tsx` |
| Enable audio on first user interaction (required by browsers) | `src/components/layout/AppLayout.tsx` |
| testada importando o app. Antes so um teste que copiava a regra para dentro | `src/components/layout/Sidebar.tsx` |
| dele (src/__tests__/improvements-validation.test.tsx) dizia cobrir isso. | `src/components/layout/Sidebar.tsx` |
| nivel e categoria vazia depois do filtro saem da lista. Mesma regra que o Sidebar | `src/components/layout/sidebar-config.ts` |
| Estatísticas: considera apenas leituras de velocidade válidas (não-nulas), | `src/components/map/MapHistoryPanel.tsx` |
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
| * Etapa 40: separa "acabou o orçamento / limite do provedor" (429) de "caiu a rede" | `src/components/orders/AddressAutocomplete.tsx` |
| não pode descobrir na cotação que ficou sem busca de endereço. | `src/components/orders/AddressAutocomplete.tsx` |
| * Campo de CEP com máscara, validação e busca ViaCEP. Após localizar | `src/components/orders/CepQuickFill.tsx` |
| * Teto por importacao — acima disso o arquivo deve ser dividido. */ | `src/components/orders/csvImport.ts` |
| * Teto de tamanho do arquivo: 5 MB cobre com folga o limite de 500 IDs. */ | `src/components/orders/csvImport.ts` |
| * Item Information (Lalamove v3) — apenas serviços que aceitam `item`. */ | `src/components/orders/newOrder/CargoSection.tsx` |
| pedido. As seções de UI recebem apenas as fatias de que precisam. | `src/components/orders/newOrder/useNewOrderController.ts` |
| fonte única já testada, em vez de reimplementar a regra na tela. | `src/components/orders/newOrder/useNewOrderForm.ts` |
| Validação E.164 dos telefones (Lalamove v3 exige celular BR válido). | `src/components/orders/newOrder/useNewOrderForm.ts` |
| geocodificacao no formulario, enviamos apenas o endereco — a API | `src/components/orders/newOrder/useOrderSubmission.ts` |
| operador NAO pode ver "sucesso" — o pedido existe, foi cobrado e nao esta | `src/components/orders/newOrder/useOrderSubmission.ts` |
| silencioso: não deve bloquear o fluxo do pedido */}); | `src/components/orders/newOrder/useOrderSubmission.ts` |
| * A view (`OrderActions`) so compoe; toda a regra de negocio — invalidacao das | `src/components/orders/orderDetail/useOrderActionsController.ts` |
| 22c55e">No prazo</span>'; | `src/components/reports/GeoHeatmap.tsx` |
| * Visible label used for aria-label and tooltip. Required for accessibility. */ | `src/components/ui/icon-button.tsx` |
| * Accessible icon-only button with required label for aria-label and tooltip. | `src/components/ui/icon-button.tsx` |
| 1) o servidor emite o challenge (o cliente anonimo nao pode gravar em | `src/contracts/schemas.generated.ts` |
| Etapa 38: Address Validation. Google-only (o Mapbox não tem equivalente; o gateway | `src/contracts/schemas.generated.ts` |
| validação (ou derrubava a função em 500, quando `req.json()` falhava). O | `src/contracts/schemas.generated.ts` |
| index.ts:104 usa Number(src.limit): string numérica é aceita e o clamp | `src/contracts/schemas.generated.ts` |
| lido aqui. A validação roda sobre o texto já lido, sem reconsumir o stream. | `src/contracts/schemas.generated.ts` |
| e deixa o job em loop PROCESSING→PENDING→PROCESSING para sempre. Toda regra de negócio | `src/contracts/schemas.generated.ts` |
| index.ts:682-684 delega a validação à Lalamove (422 com o campo exato). | `src/contracts/schemas.generated.ts` |
| O handler DEVE remover `action`/`orderId` antes de repassar (passo 5 das notas). | `src/contracts/schemas.generated.ts` |
| Falha na janela anterior nao deve quebrar o relatorio principal. | `src/hooks/useAdvancedReports.ts` |
| outra aba salvou primeiro e este update nao pode sobrescrever. */ | `src/hooks/useAlertConfigurations.ts` |
| O liga/desliga e os minutos vivem na linha do canal da regra | `src/hooks/useAlertSettings.ts` |
| Falha de leitura nao pode virar INSERT as cegas: com a chave unica | `src/hooks/useAlertSettings.ts` |
| Falhar aqui nao pode impedir a acao em si: o desfazer degrada para devolver | `src/hooks/useApprovalActions.ts` |
| que expira, é revogada ou é encerrada em outra aba não passa pelo botão | `src/hooks/useAuth.tsx` |
| dispara de hora em hora com o mesmo id e não pode zerar o cache. | `src/hooks/useAuth.tsx` |
| sem argumento refresca as 3 views; com argumento, apenas a informada. | `src/hooks/useCacheViews.ts` |
| @param limit - Quantidade de drivers (padrão: 10) | `src/hooks/useCachedStats.ts` |
| permissões — evitando orientar o usuário para ações que ele não pode executar. | `src/hooks/useContextualHints.ts` |
| SECURITY DEFINER). Centraliza a regra de negócio no banco e reduz o payload | `src/hooks/useContractV1SunsetReadiness.ts` |
| * `true` quando a proporção de `v1` já está no/abaixo do limite seguro. */ | `src/hooks/useContractV1SunsetReadiness.ts` |
| * Limite (p.p.) usado para decidir a remoção segura. */ | `src/hooks/useContractV1SunsetReadiness.ts` |
| * Tendência de longo prazo do uso de versões de contrato, lida da tabela | `src/hooks/useContractVersionUsageMonthly.ts` |
| * A janela é limitada a 6h porque o pg_net apaga `net._http_response` nesse prazo. | `src/hooks/useCronJobsHealth.ts` |
| Fonte unica: estimated_delivery (ou scheduled_at) e o prazo contratual; | `src/hooks/useDashboardStats.ts` |
| pedido sem prazo registrado fica fora da conta, nao vira "no prazo". | `src/hooks/useDashboardStats.ts` |
| Mesma regra dos outros painies: src/lib/deliveryDuration.ts | `src/hooks/useDeliveryMetrics.ts` |
| resposta no maximo de linhas (1000) sem devolver erro. Acima disso o mapa | `src/hooks/useDrivers.ts` |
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
| * `void` proposital: falha de auditoria não pode desfazer um MFA já aprovado. | `src/hooks/useMFA.ts` |
| Falhar aqui nao pode abrir tela que exige segundo fator (ver ProtectedRoute) | `src/hooks/useMFA.ts` |
| corta a resposta no maximo de linhas sem erro, entao nenhuma pagina pode ser | `src/hooks/usePendingApprovals.ts` |
| Etapa 176: o papel tem uma unica definicao (src/lib/roles.ts); aqui apenas reexporta. | `src/hooks/usePermissions.ts` |
| Falhar aqui derruba o acesso; uma oscilacao de rede nao pode expulsar o operador | `src/hooks/usePermissions.ts` |
| Verificar se usuário tem uma permissão específica | `src/hooks/usePermissions.ts` |
| "nao consegui ler os papeis" e diferente de "nao tem permissao": o gate | `src/hooks/usePermissions.ts` |
| 24 * 60 * 60 * 1000).toISOString()).limit(50), | `src/hooks/usePredictiveAnalysis.ts` |
| Get current permission status | `src/hooks/usePushNotifications.ts` |
| Request notification permission | `src/hooks/usePushNotifications.ts` |
| `src/pages` nao pode chamar `supabase.from` (etapa 173). | `src/hooks/useQueryTelemetry.ts` |
| Etapa 177: paginas explicitas. O PostgREST corta no limite do projeto sem | `src/hooks/useRateLimiting.ts` |
| Buscar logs de rate limit | `src/hooks/useRateLimiting.ts` |
| Pagina de 1000 em 1000 (limite padrao do PostgREST) ate o setimo lote, para | `src/hooks/useRecentOrders.ts` |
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
| Etapa 93: o health check nao pode virar uma chamada de 30 em 30 s a edge | `src/hooks/useSystemHealth.ts` |
| `passkey-login`): o navegador anonimo nao tem permissao para gravar em | `src/hooks/useWebAuthn.ts` |
| * Custo mínimo (string vazia = sem filtro). */ | `src/hooks/advancedReports/tipos.ts` |
| * Custo máximo (string vazia = sem filtro). */ | `src/hooks/advancedReports/tipos.ts` |
| * Limite maximo de linhas que o PostgREST devolve quando a consulta nao pede `.range()`. */ | `src/hooks/advancedReports/tipos.ts` |
| pode ter varias linhas. So a linha deste canal guarda a regra (liga/desliga | `src/lib/alertRuleChannel.ts` |
| * Uma linha por alert_type, de forma deterministica: a do canal da regra vence | `src/lib/alertRuleChannel.ts` |
| - Validação de formato (8 dígitos, não sequencial) | `src/lib/cep.ts` |
| * Antes cada tela tinha a sua regra: o Analytics somava apenas pedidos com os | `src/lib/deliveryDuration.ts` |
| apenas pelos pedidos que tem duracao mensuravel. `null` = sem dado, para a | `src/lib/deliveryDuration.ts` |
| Silently fail - métrica de uso não pode travar o mapa | `src/lib/geo-gateway.ts` |
| cidade de coleta nao ofereca — ex.: Curitiba aceita apenas CAR, HATCHBACK, | `src/lib/lalamoveCatalog.ts` |
| * `true` somente quando há motorista real atribuído. */ | `src/lib/lalamoveGuards.ts` |
| * Decide se um evento de webhook deve ser aplicado. Webhooks podem chegar | `src/lib/lalamoveGuards.ts` |
| * Regra: os **códigos** vivem em `lalamoveCatalog.ts` / `types/lalamove.ts`. | `src/lib/lalamoveLabels.ts` |
| Este módulo contém apenas apresentação — nunca lógica de negócio. | `src/lib/lalamoveLabels.ts` |
| ação quando ela é legítima — o erro remoto vira apenas rede de segurança. | `src/lib/lalamoveOrderEdit.ts` |
| - `edit`: apenas após atribuição do motorista e antes da coleta. Durante | `src/lib/lalamoveOrderEdit.ts` |
| 24 * 60) return { valid: false, iso: '', error: 'Agendamento máximo: 30 dias' }; | `src/lib/lalamoveValidation.ts` |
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
| Não altera o valor armazenado — apenas o texto visível ao usuário. | `src/lib/phone.ts` |
| * Todas as camadas (roteamento, sidebar, gates de permissão) leem daqui para não | `src/lib/roles.ts` |
| * `true` se `role` atende (ou supera) o nível de `required`. */ | `src/lib/roles.ts` |
| * `statusColor()` devolve `hsl(var(--token))`, que apenas o CSS resolve; passar | `src/lib/statusPalette.ts` |
| * Garante que a informação de status NÃO dependa apenas da cor: cada nível | `src/lib/statusPalette.ts` |
| ── Rate limit ─────────────────────────────────────────────────────────── | `src/lib/uapiErrors.ts` |
| * `true` quando o erro indica falha de autenticação e deve gerar alerta. */ | `src/lib/uapiErrors.ts` |
| * `true` quando o erro é "não existe sessão UAPI" — caso em que a tela deve | `src/lib/uapiErrors.ts` |
| Se houver apenas uma palavra, retorna as 2 primeiras letras. | `src/lib/user-display.ts` |
| dispara job nenhum: apenas recarrega. | `src/pages/JobQueuePage.tsx` |
| existiam apenas no backend: histórico por cursor, extrato/comprovantes, | `src/pages/LalamoveOperationsPage.tsx` |
| dispara WhatsApp real ao fornecedor). Em producao o botao nao deve existir. | `src/pages/LiveMapPage.tsx` |
| * Fonte única dos campos de regra. Cada item aqui precisa ter um `case` no | `src/pages/RiskRulesPage.dialogs.tsx` |
| `evaluateCondition` da edge evaluate-driver — campo sem case vira regra | `src/pages/RiskRulesPage.dialogs.tsx` |
| concedido, inclusive o que um Visualizador não pode fazer. | `src/pages/RolesPage.tsx` |
| Action Required */} | `src/pages/evaluations/EvaluationDetails.tsx` |
| * Rótulo de negócio para cada função geo (a chave é o CHECK do banco). */ | `src/pages/mapsSettings/constantes.ts` |
| regra dos demais paineis (`deliveryDurationMinutes` descarta horario invertido e | `src/pages/reports/useReportData.ts` |
| no mesmo laco, com a mesma regra (deliveryDurationMinutes descarta horario | `src/pages/reports/useReportData.ts` |
| * Precisão de geocodificação — mesmo vocabulário de negócio do edge. */ | `src/types/geo.ts` |
| * Presente somente quando o cliente habilita POD. */ | `src/types/lalamove.ts` |
| * JSON pointer — presente apenas em `ERR_INVALID_FIELD`. */ | `src/types/lalamove.ts` |
| Resume audio context if suspended (required by browsers) | `src/utils/alertSounds.ts` |
| Check if user has interacted with the page (required for audio) | `src/utils/alertSounds.ts` |
| pode ter varias linhas. So a linha deste canal guarda a regra (liga/desliga | `supabase/functions/_shared/alert-rule.ts` |
| * Uma linha por alert_type, de forma deterministica: a do canal da regra vence | `supabase/functions/_shared/alert-rule.ts` |
| * Returns a 403 response when the caller lacks the required role. `code` | `supabase/functions/_shared/auth.ts` |
| * O role é resolvido em duas etapas, para não bloquear quem tem permissão: | `supabase/functions/_shared/auth.ts` |
| regra da RLS: admin com MFA validada na sess?o (AAL2). | `supabase/functions/_shared/auth.ts` |
| // A regra aqui e igualdade com valor configurado, nunca sufixo/regex: um dominio | `supabase/functions/_shared/bitrix24-domain.ts` |
| Aceita apenas host puro (sem esquema, sem caminho, sem porta, sem espaco). | `supabase/functions/_shared/bitrix24-domain.ts` |
| // Ficam fora do `contract.test.ts` porque um modulo de teste nao pode ser | `supabase/functions/_shared/contract.fixtures.ts` |
| é o payload mínimo válido (ver OPTIONAL_BODY_CONTRACTS em schemas.ts). | `supabase/functions/_shared/contract.fixtures.ts` |
| * Caso de falha por contrato: payload + campo que deve aparecer em `error.fields`. */ | `supabase/functions/_shared/contract.fixtures.ts` |
| Contract Layer — Validação de schema + formato único de erro para todas as | `supabase/functions/_shared/contract.ts` |
| * Versão para a qual o integrador deve migrar. */ | `supabase/functions/_shared/contract.ts` |
| * Presente somente quando a versão usada está descontinuada. */ | `supabase/functions/_shared/contract.ts` |
| ── Resultado de validação (puro, testável) ────────────────────────────────── | `supabase/functions/_shared/contract.ts` |
| Falhas de validação usam SEMPRE status 422 e o formato único de erro. | `supabase/functions/_shared/contract.ts` |
| * Mesma validação de `parseJsonBody`, mas sobre um corpo JÁ LIDO. Usada pelos | `supabase/functions/_shared/contract.ts` |
| (`properties.coordinates.accuracy`) para o vocabulario de negocio `GeoPrecision`. | `supabase/functions/_shared/geo-precision.ts` |
| * Mapeamento oficial Mapbox Geocoding v6 `accuracy` -> precisao de negocio. */ | `supabase/functions/_shared/geo-precision.ts` |
| * `true` somente quando o dado tem no maximo `maxAgeMin` minutos. */ | `supabase/functions/_shared/guardian-freshness.ts` |
| * `true` somente quando o tracking foi atualizado dentro da janela aceitavel. | `supabase/functions/_shared/guardian-freshness.ts` |
| * fetch com prazo. Um provedor pendurado (e-mail, Slack, Bitrix24, n8n, | `supabase/functions/_shared/http.ts` |
| WhatsApp) sem `AbortController` trava a edge function ate o limite da | `supabase/functions/_shared/http.ts` |
| * GET com prazo, para os provedores consultados por URL. */ | `supabase/functions/_shared/http.ts` |
| * Etapa 183: prazo em chamada de terceiro. | `supabase/functions/_shared/httpTimeout.ts` |
| invocacao ate o limite de parede da plataforma — e, onde existe retry, cada | `supabase/functions/_shared/httpTimeout.ts` |
| de prazo curto nao anula o cancelamento do chamador nem vice-versa. | `supabase/functions/_shared/httpTimeout.ts` |
| * Diferencia prazo estourado de erro de rede — a mensagem vai para o log e para o 502. */ | `supabase/functions/_shared/httpTimeout.ts` |
| `ratelimits-limit-{endpoint}` / `ratelimits-remaining-{endpoint}` / | `supabase/functions/_shared/lalamove-rate-limits.ts` |
| o chamador deve ignorar o evento em vez de assumir um estado (o antigo | `supabase/functions/_shared/orderStatus.ts` |
| 1) o servidor emite o challenge (o cliente anonimo nao pode gravar em | `supabase/functions/_shared/schemas.ts` |
| Etapa 38: Address Validation. Google-only (o Mapbox não tem equivalente; o gateway | `supabase/functions/_shared/schemas.ts` |
| validação (ou derrubava a função em 500, quando `req.json()` falhava). O | `supabase/functions/_shared/schemas.ts` |
| index.ts:104 usa Number(src.limit): string numérica é aceita e o clamp | `supabase/functions/_shared/schemas.ts` |
| lido aqui. A validação roda sobre o texto já lido, sem reconsumir o stream. | `supabase/functions/_shared/schemas.ts` |
| e deixa o job em loop PROCESSING→PENDING→PROCESSING para sempre. Toda regra de negócio | `supabase/functions/_shared/schemas.ts` |
| index.ts:682-684 delega a validação à Lalamove (422 com o campo exato). | `supabase/functions/_shared/schemas.ts` |
| O handler DEVE remover `action`/`orderId` antes de repassar (passo 5 das notas). | `supabase/functions/_shared/schemas.ts` |
| - Fire-and-forget: NUNCA deve quebrar ou atrasar o fluxo principal. | `supabase/functions/_shared/telemetry.ts` |
| Ambiente sem credenciais (ex.: testes): apenas log. | `supabase/functions/_shared/telemetry.ts` |
| * A regra e gravar o serviceType real em `service_type` (text com CHECK dos 14 | `supabase/functions/_shared/vehicleType.ts` |
| coleta - via Avenida" com um "A" acentuado custa 2. A regra e agressiva de | `supabase/functions/_shared/channels/sms.ts` |
| é o mesmo do WhatsApp, então reusar a regra evita divergência entre canais. | `supabase/functions/_shared/channels/zapp.ts` |
| Sem prazo explícito vale o TTL padrão: alerta de pedido entregue meia | `supabase/functions/_shared/channels/zapp.ts` |
| Nunca lança: falta de secret não pode derrubar o despacho de alerta. | `supabase/functions/_shared/channels/zapp.ts` |
| quando o prazo de resposta vence sem nenhuma resposta. | `supabase/functions/_shared/messaging/auto-notices.ts` |
| * Prazo de resposta quando a rota do evento nao define `reply_timeout_min`. */ | `supabase/functions/_shared/messaging/auto-notices.ts` |
| * M2 (etapa 102): vencido o prazo de resposta da cobranca de confirmacao, o | `supabase/functions/_shared/messaging/auto-notices.ts` |
| hora. Erro que pode passar (rate limit, timeout) espera o fallback | `supabase/functions/_shared/messaging/dispatch.ts` |
| sai daqui. Manter a regra fora do I/O e o que permite testar o caso chato — | `supabase/functions/_shared/messaging/inbound-actions.ts` |
| frase volta para o mesmo classificador de texto, entao a regra de negocio | `supabase/functions/_shared/messaging/inbound-event.ts` |
| * A ordem importa e e a regra de negocio: id de opcao -> numero -> palavra-chave | `supabase/functions/_shared/messaging/inbound.ts` |
| não deve virar confirmação de chegada. Quem decide onde gravar (stop_proofs ou | `supabase/functions/_shared/messaging/inbound.ts` |
| de um pedido e uma falha de mensagem nao pode derrubar o pedido. | `supabase/functions/_shared/messaging/notify-driver.ts` |
| Mensagem nao pode derrubar o fluxo do pedido. | `supabase/functions/_shared/messaging/notify-driver.ts` |
| conservadora. O motor de mensagem nao pode derrubar o webhook porque uma | `supabase/functions/_shared/messaging/registry.ts` |
| * Cliente minimo de leitura. O fake dos testes implementa apenas isto. */ | `supabase/functions/_shared/messaging/registry.ts` |
| testar os casos de borda que custam dinheiro — limite por motorista, silencio | `supabase/functions/_shared/messaging/router.ts` |
| * Etapa 90: quando o fallback temporizado deve disparar. Sem `sentAt` nao ha o | `supabase/functions/_shared/messaging/router.ts` |
| * Evento que nunca e bloqueado pelo limite (M8 = motorista chegou). */ | `supabase/functions/_shared/messaging/router.ts` |
| consulta nao pode usar so o `recipient` exato. `eq` pega as linhas ja | `supabase/functions/_shared/messaging/router.ts` |
| criam duas atividades iguais no histórico do negócio. Antes de criar a | `supabase/functions/bitrix24-process-queue/concurrency.ts` |
| * Decide se a atividade de mudança de status já existe no negócio. | `supabase/functions/bitrix24-process-queue/concurrency.ts` |
| (aí o chamador deve RELER o token, e não renovar de novo). | `supabase/functions/bitrix24-process-queue/concurrency.ts` |
| Etapa 183: prazo na chamada ao Bitrix. | `supabase/functions/bitrix24-process-queue/index.ts` |
| Etapa 129: sem mapeamento, a etapa do negocio fica como esta. O fallback | `supabase/functions/bitrix24-process-queue/index.ts` |
| registrada para o negócio (etapa 199: duas execuções sobrepostas liam | `supabase/functions/bitrix24-process-queue/index.ts` |
| Etapa 183: prazo na chamada ao Bitrix. | `supabase/functions/bitrix24-sync/index.ts` |
| Etapa 244: erro de negocio do Bitrix volta em HTTP 200 com | `supabase/functions/bitrix24-sync/index.ts` |
| Parse configurations: a linha do canal da regra vence; sem ela, a | `supabase/functions/check-driver-alerts/index.ts` |
| Tracking sem atualizacao recente nao pode virar alerta: os registros | `supabase/functions/check-driver-alerts/index.ts` |
| If order is COMPLETED but no POD received after deadline | `supabase/functions/check-driver-alerts/index.ts` |
| M2 (etapa 102): vencido o prazo de resposta da cobranca, a operacao recebe | `supabase/functions/check-driver-alerts/index.ts` |
| * M-037: `/v3/cities` tem limite de 300 requisicoes por janela (docs/LALAMOVE_API_V3.md). | `supabase/functions/check-external-api/cache.ts` |
| Best-effort, igual ao gateway: a medicao nao pode derrubar o health check. | `supabase/functions/check-external-api/index.ts` |
| Geocoda um endereço fixo e devolve latência, SKU e o saldo de rate limit do | `supabase/functions/check-external-api/index.ts` |
| 4xx do provedor tambem e requisicao cobrada; 429 e limite local/do provedor, nao cobra. | `supabase/functions/check-external-api/index.ts` |
| para `cargos`/`departamentos`, que sao apenas os catalogos. | `supabase/functions/dp-sync/index.ts` |
| ============= RULE EVALUATOR ============= | `supabase/functions/evaluate-driver/index.ts` |
| deixando a regra "Ativa" e muda. Implementados aqui, que é quem decide. | `supabase/functions/evaluate-driver/index.ts` |
| Sem histórico não há taxa a acusar: regra não casa em vez de punir o novo. | `supabase/functions/evaluate-driver/index.ts` |
| Sem data de cadastro não há como afirmar que o motorista é novo: regra não casa. | `supabase/functions/evaluate-driver/index.ts` |
| O valor digitado na regra e o que soma: a tela e o texto de | `supabase/functions/evaluate-driver/index.ts` |
| bonus de regra mudar de faixa com numeros diferentes dos do calculo. | `supabase/functions/evaluate-driver/index.ts` |
| Add rule factors to reasons | `supabase/functions/evaluate-driver/index.ts` |
| apenas em `suppliers` (sede) e `supplier_branches` (filial/CD). | `supabase/functions/external-companies/index.ts` |
| Apenas administradores: leitura E escrita no banco externo rodam com a | `supabase/functions/external-db-bridge/index.ts` |
| Etapa 183: prazo nas chamadas a Tokens API. | `supabase/functions/geo-admin/index.ts` |
| Qual id o passo 3 do runbook deve revogar. `pickTokenToRevoke` devolve null | `supabase/functions/geo-admin/index.ts` |
| apenas quando ele está presente. | `supabase/functions/geo-admin/rotation.ts` |
| sozinho quando o cooldown expira. | `supabase/functions/geo-gateway/error-monitor.ts` |
| Nunca lança: observabilidade não pode derrubar a requisição de mapa. | `supabase/functions/geo-gateway/error-monitor.ts` |
| * Decide se deve alertar. Puro — testável sem banco. */ | `supabase/functions/geo-gateway/error-monitor.ts` |
| timeout, credencial revogada, rate limit), a requisição morria em 502. Este módulo faz a segunda | `supabase/functions/geo-gateway/failover.ts` |
| * Vale tentar outro provedor? Falha do provedor (5xx), credencial, rate limit e rede/timeout sim. */ | `supabase/functions/geo-gateway/failover.ts` |
| * Função geo → chave de rate limit do Mapbox (`MAPBOX_RATE_LIMITS`). */ | `supabase/functions/geo-gateway/index.ts` |
| * Limite local por minuto das APIs do Google usadas pelo gateway — guarda de segurança própria, | `supabase/functions/geo-gateway/index.ts` |
| * Função geo → chave de rate limit do Google (`GOOGLE_RATE_LIMITS`). */ | `supabase/functions/geo-gateway/index.ts` |
| Nunca lança: falha de alerta não pode derrubar a requisição de mapa. | `supabase/functions/geo-gateway/index.ts` |
| ── rate limit do provedor (espera a virada da janela) ───────────────── | `supabase/functions/geo-gateway/index.ts` |
| Etapa 76: se a janela de rate limit do provedor está cheia, aguarda a virada | `supabase/functions/geo-gateway/index.ts` |
| RATE_LIMITED, indistinguível do rate limit por minuto da etapa 32 — o front | `supabase/functions/geo-gateway/index.ts` |
| * TTL por (provider, função). 0 = não cacheia. Mapbox temporário não pode ser retido (termos) → 0. */ | `supabase/functions/geo-gateway/metering.ts` |
| * Etapa 15/211 do plano Mapbox: o TTL não pode ser só constante de código — a política de | `supabase/functions/geo-gateway/metering.ts` |
| Rate limit por chamador do geo-gateway - extraido do index.ts para ser testavel | `supabase/functions/geo-gateway/rate-limit.ts` |
| Rate limit por usuário (uid do JWT): autocomplete 60/min, demais 20/min — em memória por instância. | `supabase/functions/geo-gateway/rate-limit.ts` |
| `resolver.rateGuard`/`waitForCapacity` e pelo `geo_budget`, que é o limite que importa. | `supabase/functions/geo-gateway/rate-limit.ts` |
| Um lote maior que o limite do minuto nunca cabe: recusa sem gravar o bucket. | `supabase/functions/geo-gateway/resolver.ts` |
| (até `maxWaitMs`). Retorna `true` quando há folga; `false` se o limite continuar | `supabase/functions/geo-gateway/resolver.ts` |
| * Etapa 183: os quatro fetch desta classe herdam o prazo do wrapper. */ | `supabase/functions/geo-gateway/providers/google.ts` |
| ── Address Validation API (etapa 38; D7: desligada por padrão) ───────── | `supabase/functions/geo-gateway/providers/google.ts` |
| "Timestamp must be set to a future time" — a hora chega ao servidor do Google | `supabase/functions/geo-gateway/providers/google.ts` |
| Etapa 183: matrix de ate 625 elementos nao cabe no prazo curto. | `supabase/functions/geo-gateway/providers/google.ts` |
| Baixa a imagem inteira: prazo de lote, mas com prazo. | `supabase/functions/geo-gateway/providers/google.ts` |
| * Prazo por natureza da chamada. Lote de matrix/geocode recebe prazo maior em `call()`. */ | `supabase/functions/geo-gateway/providers/mapbox.ts` |
| * HTTP com o token do provedor. `consume` diz quantos slots do rate limit esta chamada | `supabase/functions/geo-gateway/providers/mapbox.ts` |
| Matrix/geocode-batch legitimamente passam de 25 s: vao com prazo de lote. | `supabase/functions/geo-gateway/providers/mapbox.ts` |
| 1 slot de rate limit por consulta, não por requisição | `supabase/functions/geo-gateway/providers/mapbox.ts` |
| Baixa a imagem inteira: prazo longo, mas com prazo. | `supabase/functions/geo-gateway/providers/mapbox.ts` |
| * Etapa 38 do plano de 100 etapas: resultado de validação de endereço. | `supabase/functions/geo-gateway/providers/types.ts` |
| * Etapa 38: validação de endereço. Opcional — o gateway devolve 501 quando ausente, | `supabase/functions/geo-gateway/providers/types.ts` |
| Provedor desligado / orçamento estourado / rate limit: não é falha do job. | `supabase/functions/job-worker/index.ts` |
| - `limit` default 100, teto de 500 por execução — o cap diário do provedor é | `supabase/functions/job-worker/index.ts` |
| controlado pelo `geo-gateway` (orçamento + rate limit), não aqui; | `supabase/functions/job-worker/index.ts` |
| coordenada aproximada não pode passar como exata num pedido que será despachado. | `supabase/functions/job-worker/index.ts` |
| Etapa 49: `traffic:false` explícito no tracado. O polilinha de longo prazo | `supabase/functions/job-worker/index.ts` |
| // De `alert_configurations` sobra apenas o liga/desliga. A linha de LATE_DELIVERY | `supabase/functions/job-worker/index.ts` |
| * Etapa 48 (D9): deslocamento minimo para justificar nova medicao. */ | `supabase/functions/job-worker/index.ts` |
| suficiente. Regra: so recalcula se passou mais de 60 s do ultimo refresh | `supabase/functions/job-worker/index.ts` |
| … +102 linhas — lista completa em `context.json` | |
