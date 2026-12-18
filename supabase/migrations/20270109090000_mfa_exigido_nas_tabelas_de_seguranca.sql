-- G-03 (auditoria de 14/12): o segundo fator so existia no front. Quem tivesse
-- a senha de um admin/manager - e portanto o JWT de sessao de primeiro fator -
-- lia IP whitelist, bloqueio geografico, pedidos de reset e configuracoes de
-- alerta sem nunca cumprir o MFA. As policies abaixo passam a exigir aal2.
--
-- Fora do escopo, de proposito: a leitura de alertas (admins/gestores/viewers
-- precisam enxergar o painel para configurar destino) e "Users can request own
-- password reset" (a pessoa ainda nao esta logada).

grant execute on function public.current_aal2() to authenticated;

-- 1) ip_whitelist (a tabela tem SELECT/INSERT/UPDATE/DELETE/ALL separadas)
drop policy if exists "Admins can manage IP whitelist" on public.ip_whitelist;
create policy "Admins can manage IP whitelist" on public.ip_whitelist
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2())
  with check (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

drop policy if exists "Admins can delete whitelist" on public.ip_whitelist;
create policy "Admins can delete whitelist" on public.ip_whitelist
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

drop policy if exists "Admins can insert whitelist" on public.ip_whitelist;
create policy "Admins can insert whitelist" on public.ip_whitelist
  for insert to authenticated
  with check (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

drop policy if exists "Admins can update whitelist" on public.ip_whitelist;
create policy "Admins can update whitelist" on public.ip_whitelist
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2())
  with check (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

-- 2) geo_blocks
drop policy if exists "Admins can manage geo blocks" on public.geo_blocks;
create policy "Admins can manage geo blocks" on public.geo_blocks
  for all to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2())
  with check (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

drop policy if exists "Managers can view geo blocks" on public.geo_blocks;
create policy "Managers can view geo blocks" on public.geo_blocks
  for select to authenticated
  using (public.has_role(auth.uid(), 'manager'::public.app_role) and public.current_aal2());

-- 3) password_reset_requests (escrita)
drop policy if exists "Admins can update reset requests" on public.password_reset_requests;
create policy "Admins can update reset requests" on public.password_reset_requests
  for update to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2())
  with check (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

-- 4) alert_configurations (escrever quem recebe alerta critico e seguranca)
drop policy if exists "Managers can insert alert configs" on public.alert_configurations;
create policy "Managers can insert alert configs" on public.alert_configurations
  for insert to authenticated
  with check ((public.has_role(auth.uid(), 'admin'::public.app_role) or public.has_role(auth.uid(), 'manager'::public.app_role))
              and public.current_aal2());

drop policy if exists "Managers can update alert configs" on public.alert_configurations;
create policy "Managers can update alert configs" on public.alert_configurations
  for update to authenticated
  using ((public.has_role(auth.uid(), 'admin'::public.app_role) or public.has_role(auth.uid(), 'manager'::public.app_role))
         and public.current_aal2())
  with check ((public.has_role(auth.uid(), 'admin'::public.app_role) or public.has_role(auth.uid(), 'manager'::public.app_role))
              and public.current_aal2());

drop policy if exists "Admins can delete alert configs" on public.alert_configurations;
create policy "Admins can delete alert configs" on public.alert_configurations
  for delete to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

-- 5) Leituras que nao cabem ao gerente sem o segundo fator: viram leitura de admin.
drop policy if exists "Managers can view IP whitelist" on public.ip_whitelist;
create policy "Admins can view IP whitelist" on public.ip_whitelist
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

drop policy if exists "Admins and managers can view reset requests" on public.password_reset_requests;
create policy "Admins can view reset requests" on public.password_reset_requests
  for select to authenticated
  using (public.has_role(auth.uid(), 'admin'::public.app_role) and public.current_aal2());

-- 6) Guarda: nenhuma policy destas tabelas pode voltar a aceitar admin/manager
--    sem o segundo fator. As excecoes saem pelo nome exato.
do $$
declare v_ruim text;
begin
  select p.policyname into v_ruim
    from pg_policies p
   where p.schemaname = 'public'
     and p.tablename in ('ip_whitelist','geo_blocks','alert_configurations','password_reset_requests')
     and p.policyname not in (
           'Admins managers can view alert configs',
           'Viewers can view alert configs',
           'Users can request own password reset')
     and (coalesce(p.qual, '') !~ 'current_aal2'
          and coalesce(p.with_check, '') !~ 'current_aal2')
   limit 1;
  if v_ruim is not null then
    raise exception 'policy de seguranca sem exigencia de aal2: %', v_ruim;
  end if;
end $$;
