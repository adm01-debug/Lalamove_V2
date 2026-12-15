-- SQL recuperado do ledger de producao (supabase_migrations.schema_migrations).
--
-- A versao foi aplicada direto no banco e o arquivo do repositorio ficou so com comentario.
-- Sem o SQL aqui o check-migration-drift acusa divergencia de conteudo. O texto abaixo e o
-- statement exato registrado no ledger, entao rodar de novo nao tem efeito (DROP IF EXISTS / REVOKE).

revoke execute on function public.geo_audit_config() from public, anon, authenticated;
revoke execute on function public.geo_budget_status() from public, anon;
revoke execute on function public.geo_emit_event(uuid, uuid, alert_type, integer, numeric, numeric, numeric, integer, text, text, boolean, jsonb) from anon;
revoke execute on function public.geo_evaluate_tracking() from public, anon, authenticated;
revoke execute on function public.geo_usage_increment(text, text, text, integer) from public, anon, authenticated;
