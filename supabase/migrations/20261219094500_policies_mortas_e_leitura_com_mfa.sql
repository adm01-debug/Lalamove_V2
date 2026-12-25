-- Fecha as policies que so existem no papel: uma chama funcao revogada e a
-- outra sobrou do seed permissivo, inerte apenas porque anon perdeu os grants.
--
-- Item 781 — "MFA admins can insert/update/delete roles" (20260712202439:17-31)
--   chamam public.is_aal2() no USING/WITH CHECK. 20260715164406:8 revogou
--   is_aal2() de `authenticated`; 20270110002000:35 devolveu o grant para
--   alinhar o repositorio a producao (onde o grant nunca faltou), mas a policy
--   seguia dependendo de funcao que nao e chamavel de dentro de RLS e que
--   nenhuma outra policy usa.
--   Troca por public.current_aal2() (le o claim `aal` do proprio JWT, sem
--   chamar funcao revogada), o mesmo gate das RPCs admin_* de 20261203190000.
--   A escrita direta continua fechada para quem nao e admin com MFA — nada e
--   reaberto; some so a dependencia da funcao morta.
--
-- Item 867 — "Public can view alert configs" (20260828000001:111, TO anon
--   USING true). 20261231230000 ja a removeu do replay de migrations; aqui a
--   limpeza e repetida e verificada na mesma transacao para banco que tenha
--   ficado com a policy (banco recriado antes daquela migration entrar).
--
-- Idempotente: o bloco final aborta se qualquer uma sobreviver.
--
-- Quando aplicar: 20270110002000 (grant de is_aal2 para authenticated) e
-- carimbada 2027 no repositorio. Nao ha dependencia entre as duas — esta troca
-- a funcao das policies e o GRANT existe em producao desde sempre —, mas o
-- deploy aplica em ordem de timestamp, entao o registro no ledger acontece
-- quando essa migration entrar.

begin;

drop policy if exists "MFA admins can insert roles" on public.user_roles;
drop policy if exists "MFA admins can update roles" on public.user_roles;
drop policy if exists "MFA admins can delete roles" on public.user_roles;

create policy "MFA admins can insert roles"
  on public.user_roles for insert
  to authenticated
  with check (public.has_role(auth.uid(), 'admin') and public.current_aal2());

create policy "MFA admins can update roles"
  on public.user_roles for update
  to authenticated
  using (public.has_role(auth.uid(), 'admin') and public.current_aal2())
  with check (public.has_role(auth.uid(), 'admin') and public.current_aal2());

create policy "MFA admins can delete roles"
  on public.user_roles for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin') and public.current_aal2());

drop policy if exists "Public can view alert configs" on public.alert_configurations;

do $$
declare
  v_mortas int;
  v_anon int;
begin
  -- 1) Nenhuma policy de user_roles pode citar is_aal2().
  select count(*) into v_mortas
    from pg_policies
   where schemaname = 'public'
     and tablename = 'user_roles'
     and (coalesce(qual, '') || coalesce(with_check, '')) ilike '%is_aal2%';
  if v_mortas > 0 then
    raise exception 'ainda ha % policy(s) de user_roles chamando is_aal2()', v_mortas;
  end if;

  -- 2) As tres policies de escrita por MFA existem e usam current_aal2().
  select count(*) into v_mortas
    from pg_policies
   where schemaname = 'public'
     and tablename = 'user_roles'
     and policyname in ('MFA admins can insert roles',
                        'MFA admins can update roles',
                        'MFA admins can delete roles')
     and coalesce(qual, '') || coalesce(with_check, '') ilike '%current_aal2%';
  if v_mortas <> 3 then
    raise exception 'esperava 3 policies de escrita com current_aal2() em user_roles, encontrei %', v_mortas;
  end if;

  -- 3) Nenhuma policy de alert_configurations pode ser TO anon com USING true.
  select count(*) into v_anon
    from pg_policies
   where schemaname = 'public'
     and tablename = 'alert_configurations'
     and 'anon' = any(roles)
     and coalesce(qual, 'true') = 'true';
  if v_anon > 0 then
    raise exception 'ainda ha % policy(s) de alert_configurations abertas para anon', v_anon;
  end if;
end;
$$;

commit;
