-- Etapa 014 (C-013): fecha a lacuna que a 20261128140000 deixou na gest?o de
-- pap?is.
--
-- Estado em produ??o conferido em 2026-12-03 (pg_policies): as tr?s policies
-- permissivas de 20260828000003 j? n?o existem e a de leitura ? a restrita
-- ("Users can view own roles": o pr?prio papel ou admin). O que sobrou:
--
--   * "MFA admins can update roles" usa has_role(auth.uid(), 'admin') no USING e
--     no WITH CHECK. has_role tem EXECUTE para `authenticated` (conferido em
--     pg_proc), mas 20260715164406 revogou is_aal2() de `authenticated`; uma
--     policy N?O roda com o RLS desligado, ent?o o SELECT/UPDATE de um admin
--     falha com "permission denied for function is_aal2" em vez de liberar.
--   * o painel de pap?is (src/hooks/useRole.ts) precisa LISTAR a base inteira
--     para atribuir papel a quem ainda n?o tem nenhum; com a policy restrita o
--     upsert cai em RLS para usu?rios sem linha em user_roles, e o mesmo
--     upsert n?o informa assigned_by ? a auditoria de quem concedeu se perde.
--
-- Corre??o: RPCs com gate expl?cito (admin + aal2), que resolvem os dois pontos
-- sem reabrir escrita direta para `authenticated`:
--   admin_list_user_roles()        ? leitura da base inteira para o painel
--   admin_assign_user_role(...)    ? upsert com assigned_by = auth.uid()
--   admin_revoke_user_role(...)    ? revoga??o com auditoria em audit_log
--
-- Revers?o: drop function public.admin_revoke_user_role(text, public.app_role);
--           drop function public.admin_assign_user_role(text, public.app_role, text, timestamptz, text);
--           drop function public.admin_list_user_roles();
--           (o front volta a escrever direto em user_roles).

create or replace function public.current_aal2()
returns boolean
language sql
stable
as $$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$$;

revoke all on function public.current_aal2() from public, anon;
grant execute on function public.current_aal2() to authenticated, service_role;

-- Lista pap?is (inclusive inativos) para o painel. O filtro por e-mail/nome usa
-- auth.users, por isso a fun??o n?o ? exposta a quem n?o ? admin.
create or replace function public.admin_list_user_roles()
returns table (
  id uuid,
  user_id uuid,
  role public.app_role,
  is_active boolean,
  notes text,
  expires_at timestamptz,
  assigned_by uuid,
  created_at timestamptz,
  email text
)
language plpgsql
security definer
set search_path = public, auth
as $$
begin
  if not (public.has_role(auth.uid(), 'admin') and public.current_aal2()) then
    raise exception 'gestao de papeis exige admin com MFA validada (aal2)'
      using errcode = '42501';
  end if;

  return query
    select ur.id, ur.user_id, ur.role, ur.is_active, ur.notes, ur.expires_at,
           ur.assigned_by, ur.created_at, u.email::text
      from public.user_roles ur
      left join auth.users u on u.id = ur.user_id
     order by ur.role, ur.created_at;
end;
$$;

revoke all on function public.admin_list_user_roles() from public, anon;
grant execute on function public.admin_list_user_roles() to authenticated, service_role;

create or replace function public.admin_assign_user_role(
  p_user_id uuid,
  p_role public.app_role,
  p_notes text default null,
  p_expires_at timestamptz default null,
  p_email text default null
)
returns public.user_roles
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_row public.user_roles;
  v_user_id uuid := p_user_id;
begin
  if not (public.has_role(auth.uid(), 'admin') and public.current_aal2()) then
    raise exception 'gestao de papeis exige admin com MFA validada (aal2)'
      using errcode = '42501';
  end if;

  -- Atribui??o por e-mail: o painel n?o tem a lista de toda a base, ent?o o
  -- e-mail ? a forma natural de identificar quem recebe o papel.
  if v_user_id is null and p_email is not null then
    select id into v_user_id from auth.users where lower(email) = lower(trim(p_email));
  end if;

  if v_user_id is null then
    raise exception 'usuario nao encontrado: informe uuid ou e-mail cadastrado'
      using errcode = '22023';
  end if;

  insert into public.user_roles as ur (user_id, role, is_active, notes, expires_at, assigned_by)
  values (v_user_id, p_role, true, p_notes, p_expires_at, auth.uid())
  on conflict (user_id, role) do update
     set is_active = true,
         notes = coalesce(excluded.notes, ur.notes),
         expires_at = excluded.expires_at,
         assigned_by = auth.uid()
  returning * into v_row;

  return v_row;
end;
$$;

revoke all on function public.admin_assign_user_role(uuid, public.app_role, text, timestamptz, text) from public, anon;
grant execute on function public.admin_assign_user_role(uuid, public.app_role, text, timestamptz, text) to authenticated, service_role;

create or replace function public.admin_revoke_user_role(
  p_user_id uuid,
  p_role public.app_role
)
returns public.user_roles
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_row public.user_roles;
begin
  if not (public.has_role(auth.uid(), 'admin') and public.current_aal2()) then
    raise exception 'gestao de papeis exige admin com MFA validada (aal2)'
      using errcode = '42501';
  end if;

  update public.user_roles
     set is_active = false
   where user_id = p_user_id
     and role = p_role
  returning * into v_row;

  if v_row.id is null then
    raise exception 'papel % nao encontrado para o usuario', p_role
      using errcode = '22023';
  end if;

  begin
    insert into public.audit_log (user_id, action, resource_type, resource_id, changes)
    values (auth.uid(), 'revoke_role', 'user_roles', v_row.id,
            jsonb_build_object('user_id', p_user_id, 'role', p_role));
  exception when undefined_table or undefined_column then
    null;
  end;

  return v_row;
end;
$$;

revoke all on function public.admin_revoke_user_role(uuid, public.app_role) from public, anon;
grant execute on function public.admin_revoke_user_role(uuid, public.app_role) to authenticated, service_role;
