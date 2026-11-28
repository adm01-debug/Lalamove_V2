-- ============================================================================
-- Etapa 020 / A-005 — todo usuario existente virou admin e papeis desativados
-- foram reativados em massa.
--
-- 1) 20260828000002_dashboard_fixes.sql:26-34 e 20260828000003_comprehensive_rls_fix.sql:22-27:
--      INSERT INTO public.s20_user_roles (user_id, role) SELECT au.id, 'admin' FROM auth.users au
--      WHERE NOT EXISTS (...)
--    -> todo usuario sem linha em user_roles virou ADMINISTRADOR. O default da
--    coluna e 'viewer' (20251231115949:12); escolheram o papel mais alto.
-- 2) 20260828000004_populate_permissions.sql:88-90:
--      UPDATE public.s20_user_roles SET is_active = true WHERE is_active IS NULL OR is_active = false;
--    -> reativou papeis desativados. has_role (20260712210653:8-15) filtra por
--    is_active = true, entao toda revogacao feita por desativacao foi desfeita.
--
-- Correcao por NOMINAL, nunca em massa:
--   * admins com assigned_by IS NULL = sinal exato do INSERT automatico (aquelas
--     duas migrations nao informaram assigned_by). A lista vai para audit_log ANTES
--     do DELETE, com o comando de reconcessao.
--   * reativa apenas a desativacao automatica de 20260828000004, reconhecivel pelo
--     timestamp da migration no CREATED_AT da linha (created_at < '2026-08-29 00:00:00Z').
--     Desativacao feita por humano depois disso continua desativada.
--   * viewer/operator/manager nao sao tocados em nenhum passo.
--
-- Pre-requisito em runtime: as policies abertas de user_roles precisam estar
-- fechadas (PR #422 / 20261128140000_harden_user_roles_rls.sql). Sem isso qualquer
-- logado insere a propria linha 'admin' e desfaz este ajuste — a migration aborta.
--
-- REVERTER: reconceder nominalmente
--   insert into public.s20_user_roles (user_id, role, assigned_by, notes)
--   select u.user_id, 'admin'::public.app_role, auth.uid(), 'restaurado apos 20261128170000'
--     from (select unnest('<lista do audit_log>')) ... ;
--   e reativar quem constar em audit_log action='revoke_mass_admin'.
-- ============================================================================

-- begin;


-- 1) Pre-condicao: policies permissivas de escrita devem ter saido (PR #422).
do $$
declare
  v_abertas text[];
begin
  select array_agg(policyname) into v_abertas
    from public.s20_policies
   where true
     and cmd in ('INSERT', 'UPDATE', 'ALL')
     and (with_check = 'true' or with_check is null)
     and roles::text like '%authenticated%';
  if v_abertas is not null then
    raise exception 'policies abertas de user_roles ainda ativas (%): aplique 20261128140000_harden_user_roles_rls.sql antes', v_abertas;
  end if;
end $$;

-- 2) Revoga os admins concedidos automaticamente (assigned_by IS NULL).
do $$
declare
  v_afetados uuid[];
begin
  select array_agg(distinct ur.user_id) into v_afetados
    from public.s20_user_roles ur
   where ur.role = 'admin'::public.app_role
     and ur.assigned_by is null;

  if v_afetados is not null then
    begin
      insert into public.s20_audit_log (action, resource_type, resource_id, changes)
      select 'revoke_mass_admin', 's20_user_roles', u::text,
             jsonb_build_object(
               'motivo', 'auto-admin em massa de 20260828000002:26-34 e 20260828000003:22-27',
               'como_reconceder', format($f$insert into public.s20_user_roles (user_id, role, assigned_by, notes) values ('%s', 'admin', 'COLOQUE_O_UUID_DO_ADMIN', 'concedido manualmente');$f$, u))
        from unnest(v_afetados) u;
    exception when undefined_table or undefined_column then
      raise notice 'audit_log indisponivel: lista de % admin(s) automaticos nao registrada', array_length(v_afetados, 1);
    end;

    delete from public.s20_user_roles
     where role = 'admin'::public.app_role
       and assigned_by is null
       and user_id = any (v_afetados);
    raise notice 'removidos % papel(es) admin concedidos automaticamente', array_length(v_afetados, 1);
  else
    raise notice 'nenhum admin automatico a remover';
  end if;
end $$;

-- 3) Reativa apenas a desativacao em massa de 20260828000004:88-90.
with reativados as (
  update public.s20_user_roles
     set is_active = true
   where is_active = false
     -- created_at, nao updated_at: as linhas de 20260828000004:88-90 foram CRIADAS
     -- por ela (insert_logical_date do ledger), enquanto updated_at acompanha a
     -- desativacao real — uma desativacao humana de hoje tem updated_at de hoje e
     -- created_at antigo, entao updated_at nao separa os dois casos.
     and created_at < timestamptz '2026-08-29 00:00:00+00'   -- 20260828000004 rodou em 28/08
  returning user_id, role
)
select count(*) as reativados from reativados;

-- 4) Assercao: nao deixar o painel sem administrador.
do $$
begin
  if not exists (select 1 from public.s20_user_roles where role = 'admin'::public.app_role) then
    raise exception 'a migration removeria TODOS os admins: reconceda o dono antes (insert into public.s20_user_roles(user_id, role, assigned_by, notes) values (''<uuid do dono>'', ''admin'', ''<uuid de quem autoriza>'', ''concedido manualmente''))';
  end if;
end $$;

-- 5) Assercao: nenhuma policy permissiva remanescente.
do $$
declare
  v_restantes text[];
begin
  select array_agg(policyname) into v_restantes
    from public.s20_policies
   where true
     and cmd in ('INSERT', 'UPDATE', 'ALL')
     and (with_check = 'true' or with_check is null)
     and roles::text like '%authenticated%';
  if v_restantes is not null then
    raise exception 'policy permissiva sobreviveu em user_roles: %', v_restantes;
  end if;
end $$;

-- commit;
