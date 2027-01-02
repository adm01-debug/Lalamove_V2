-- Desfaz a 20270110170000: devolve regras e permissoes de antes.
-- Nao apaga dado: registros_arquivados e o que esta nele ficam como estao. TRUNCATE nao volta.
begin;

drop function if exists public.arquivar_registro(text, text);

drop policy if exists "Dono le os contatos" on public.contacts;
drop policy if exists "Dono cria contato" on public.contacts;
drop policy if exists "Dono altera contato" on public.contacts;
drop policy if exists "Users manage their own contacts" on public.contacts;
create policy "Users manage their own contacts" on public.contacts
  for all using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

drop policy if exists "admin le opt-outs" on public.notification_optouts;
drop policy if exists "admin cria opt-out" on public.notification_optouts;
drop policy if exists "admin altera opt-out" on public.notification_optouts;
drop policy if exists "admin gerencia opt-outs" on public.notification_optouts;
create policy "admin gerencia opt-outs" on public.notification_optouts
  for all to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

do $volta$
declare
  r record;
begin
  for r in
    select * from (values
      ('active_tracking', 'Admins can delete tracking', 'authenticated', 'gerencia'),
      ('alert_configurations', 'Admins can delete alert configs', 'authenticated', 'admin_aal2'),
      ('alerts', 'Managers can delete alerts', 'authenticated', 'gerencia'),
      ('alerts_sent', 'Admins can delete alerts sent', 'authenticated', 'admin'),
      ('driver_approval_queue', 'Admins can delete approvals', 'authenticated', 'admin'),
      ('driver_evaluations', 'Admins can delete evaluations', 'authenticated', 'admin'),
      ('driver_incidents', 'Admins can delete incidents', 'authenticated', 'admin'),
      ('driver_locations', 'Managers can delete driver locations', 'authenticated', 'gerencia'),
      ('email_verifications', 'Admins can delete verifications', 'authenticated', 'admin'),
      ('lalamove_order_replacements', 'Admins can delete order_replacements', 'authenticated', 'admin'),
      ('lalamove_status_history', 'Admins can delete status history', 'authenticated', 'admin'),
      ('lalamove_stop_proofs', 'Admins can delete stop_proofs', 'authenticated', 'admin'),
      ('login_attempts', 'Admins can delete login attempts', 'public', 'admin'),
      ('password_reset_tokens', 'Admins can delete reset tokens', 'authenticated', 'admin'),
      ('webhook_events', 'Admins can delete events', 'authenticated', 'admin')
    ) as v(tabela, regra, papel, quem)
  loop
    continue when to_regclass('public.' || r.tabela) is null;
    execute format('drop policy if exists %I on public.%I', r.regra, r.tabela);
    execute format('create policy %I on public.%I for delete to %I using (%s)', r.regra, r.tabela, r.papel,
      case r.quem
        when 'admin' then $q$public.has_role((select auth.uid()), 'admin'::public.app_role)$q$
        when 'admin_aal2' then $q$public.has_role((select auth.uid()), 'admin'::public.app_role) and public.current_aal2()$q$
        else $q$public.has_role((select auth.uid()), 'admin'::public.app_role) or public.has_role((select auth.uid()), 'manager'::public.app_role)$q$
      end);
    execute format('grant delete on public.%I to authenticated', r.tabela);
  end loop;
end
$volta$;

grant delete on public.contacts, public.notification_optouts, public.drivers, public.lalamove_orders to authenticated;

alter table public.contacts drop constraint if exists contacts_owner_id_fkey;
alter table public.contacts add constraint contacts_owner_id_fkey
  foreign key (owner_id) references auth.users(id) on delete cascade;

commit;
