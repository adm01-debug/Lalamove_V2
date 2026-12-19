# Realtime

## Publications

| publication | all tables | insert | update | delete | truncate |
|---|---|---|---|---|---|
| supabase_realtime | não | sim | sim | sim | sim |
| supabase_realtime_messages_publication | não | sim | não | não | não |

## Tabelas publicadas (Postgres Changes)

| publication | tabela | replica identity |
|---|---|---|
| supabase_realtime | public.auth_logs | full |
| supabase_realtime | public.blocked_ips | full |
| supabase_realtime | public.lalamove_order_replacements | full |
| supabase_realtime | public.lalamove_stop_proofs | full |
| supabase_realtime | public.mfa_sessions | full |
| supabase_realtime | public.new_device_alerts | full |
| supabase_realtime | public.notification_messages | full |
| supabase_realtime | public.report_presets | full |
| supabase_realtime_messages_publication | realtime.messages |  |

## Broadcast / Presence (policies em realtime.messages)

_nenhum_
