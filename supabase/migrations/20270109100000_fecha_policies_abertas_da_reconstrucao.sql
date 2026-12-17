-- G-01 / C-banco 1.1 e 1.2 (auditoria de 14/12).
--
-- 20260828000003_comprehensive_rls_fix.sql abre "Authenticated full access
-- <tabela>" FOR ALL TO authenticated USING (true) em 13 tabelas - inclusive
-- audit_log, job_queue, auth_logs e risk_rules. Em producao essas policies
-- foram removidas a mao ao longo do tempo, mas nada no repositorio as remove:
-- um banco recriado do zero (teste, restore, desastre) entrega a qualquer
-- usuario logado leitura e escrita no log de auditoria e na fila de jobs.
--
-- Esta migration remove todas e, no fim, ABORTA se alguma tiver sobrado.

-- 1) Remove em qualquer tabela que exista hoje (nao confia na lista fixa).
do $$
declare v_ruim record;
begin
  for v_ruim in
    select tablename, policyname
      from pg_policies
     where schemaname = 'public'
       and policyname like 'Authenticated full access%'
  loop
    execute format('drop policy %I on public.%I', v_ruim.policyname, v_ruim.tablename);
    raise notice 'removida policy aberta % de %', v_ruim.policyname, v_ruim.tablename;
  end loop;
end $$;

-- 2) As tabelas da lista da 20260828000003 que ainda podem aparecer em banco
--    recriado por outra migration: cobre o nome exato derivado da tabela.
do $$
declare
  v_tabelas text[] := array[
    'notification_history','notification_preferences','cron_jobs',
    'webhook_events','risk_rules','system_logs','audit_log','job_queue',
    'auth_logs','feature_flags','saved_views','user_preferences','dashboard_widgets'
  ];
  v_nome text;
begin
  foreach v_nome in array v_tabelas loop
    if exists (select 1 from information_schema.tables
                where table_schema = 'public' and table_name = v_nome) then
      execute format('drop policy if exists "Authenticated full access %I" on public.%I', v_nome, v_nome);
      execute format('drop policy if exists "Authenticated full access" on public.%I', v_nome);
      execute format('drop policy if exists "authenticated full access %I" on public.%I', v_nome, v_nome);
    end if;
  end loop;
end $$;

-- 3) Guarda: reprova a migration (e portanto o banco recriado) se sobrar alguma.
do $$
declare v_sobra text;
begin
  select string_agg(tablename || ' -> ' || policyname, '; ')
    into v_sobra
    from pg_policies
   where schemaname = 'public'
     and policyname like 'Authenticated full access%';
  if v_sobra is not null then
    raise exception 'policy aberta para authenticated sobrou: %', v_sobra;
  end if;
end $$;
