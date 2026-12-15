-- Encerra o SELECT de authenticated na materialized view driver_stats_cache.
--
-- A MV carrega nome, telefone, risco e volume de entregas de todos os
-- motoristas. Como materialized view nao aceita RLS, a unica defesa e o GRANT:
-- o front deixou de ler a MV direto (src/hooks/useCachedStats.ts le pela RPC
-- driver_stats_manager, criada em 20261228092000_rpc_driver_stats_manager.sql)
-- e a RPC e SECURITY DEFINER com guarda de papel (manager/admin).
--
-- Dividido em duas etapas de proposito: a RPC entrou primeiro (20261228092000),
-- o front foi mergeado e deployado, e so agora o grant da MV e fechado -- se o
-- revoke fosse na mesma migration, /cache-monitoring recebia "permission denied"
-- na janela entre aplicar o banco e subir o bundle novo.
--
-- Nada mais le a MV: refresh_cache_view, driver_stats_manager e cache_view_count
-- sao SECURITY DEFINER com owner postgres, portanto nao dependem de grant de
-- authenticated. O cron de refresh roda como postgres.

revoke all on table public.driver_stats_cache from PUBLIC, anon, authenticated;
grant select on table public.driver_stats_cache to service_role;

do $$
declare
  v_exposto text;
begin
  if has_table_privilege('authenticated', 'public.driver_stats_cache', 'SELECT') then
    raise exception 'authenticated ainda le driver_stats_cache';
  end if;

  if has_table_privilege('anon', 'public.driver_stats_cache', 'SELECT') then
    raise exception 'anon ainda le driver_stats_cache';
  end if;

  if not has_table_privilege('service_role', 'public.driver_stats_cache', 'SELECT') then
    raise exception 'service_role perdeu select em driver_stats_cache';
  end if;

  select string_agg(p.proname, ', ') into v_exposto
  from pg_proc p
  join pg_namespace n on n.oid = p.pronamespace
  where n.nspname = 'public'
    and p.proname in ('refresh_cache_view', 'driver_stats_manager', 'cache_view_count')
    and not p.prosecdef;

  if v_exposto is not null then
    raise exception 'funcao que le a MV deixou de ser security definer: %', v_exposto;
  end if;

  if to_regprocedure('public.driver_stats_manager(text,integer)') is null then
    raise exception 'RPC driver_stats_manager ausente: o front ficaria sem os dados do cache';
  end if;
end $$;