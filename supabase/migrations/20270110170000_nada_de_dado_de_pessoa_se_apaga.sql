-- E167: dado de pessoa nao se apaga, arquiva-se.
-- 1. Nenhum papel do app apaga direto as tabelas com dado de pessoa.
-- 2. Onde a tela tinha "excluir" (contato, incidente, evento, configuracao de alerta,
--    opt-out), arquivar_registro() move a linha inteira para registros_arquivados.
--    Nenhuma leitura muda (site, funcoes e visoes) e o mesmo telefone pode ser cadastrado de novo.
-- 3. Apagar uma conta de acesso deixa de levar os contatos junto.
-- Rodar de novo da o mesmo resultado.
-- Reversao: supabase/rollbacks/20270110170000_nada_de_dado_de_pessoa_se_apaga.sql
begin;

create table if not exists public.registros_arquivados (
  id            uuid primary key default gen_random_uuid(),
  tabela        text not null,
  chave         text not null,
  registro      jsonb not null,
  arquivado_por uuid,
  arquivado_em  timestamptz not null default now()
);
comment on table public.registros_arquivados is
  'E167: copia integral do que as telas tiraram de uso. So cresce: nao apague.';

alter table public.registros_arquivados enable row level security;
revoke all on public.registros_arquivados from public, anon, authenticated, service_role;
grant select on public.registros_arquivados to service_role;
drop policy if exists "service role le o arquivo" on public.registros_arquivados;
create policy "service role le o arquivo" on public.registros_arquivados
  for select to service_role using (true);

-- SECURITY DEFINER: a checagem de autorizacao repete a regra que cada tabela tinha para apagar.
create or replace function public.arquivar_registro(p_tabela text, p_chave text)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, pg_temp
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_filtro text := 't.id = $1::uuid';
  v_linhas integer;
begin
  if v_uid is null then
    raise exception 'E167: arquivar exige usuario identificado' using errcode = '42501';
  end if;

  if p_tabela = 'contacts' then
    v_filtro := 't.id = $1::uuid and t.owner_id = $2';
  elsif p_tabela in ('driver_incidents', 'webhook_events', 'alert_configurations', 'notification_optouts') then
    if not public.has_role(v_uid, 'admin'::public.app_role)
       or (p_tabela = 'alert_configurations' and not public.current_aal2()) then
      raise exception 'E167: sem permissao para arquivar' using errcode = '42501';
    end if;
    if p_tabela = 'notification_optouts' then
      v_filtro := 't.phone = $1';
    end if;
  else
    raise exception 'E167: tabela sem arquivamento' using errcode = '22023';
  end if;

  -- Um comando so: ou a linha vai inteira para o arquivo, ou nada muda.
  execute format(
    'with movido as (delete from public.%I t where %s returning *) '
    'insert into public.registros_arquivados (tabela, chave, registro, arquivado_por) '
    'select $3, $1, to_jsonb(movido), $2 from movido', p_tabela, v_filtro)
    using p_chave, v_uid, p_tabela;
  get diagnostics v_linhas = row_count;
  return v_linhas > 0;
end
$fn$;

revoke all on function public.arquivar_registro(text, text) from public, anon;
grant execute on function public.arquivar_registro(text, text) to authenticated;

-- Regras "para tudo" (ALL) tambem apagavam: viram ler, criar e alterar, com a mesma condicao.
drop policy if exists "Users manage their own contacts" on public.contacts;
drop policy if exists "Dono le os contatos" on public.contacts;
create policy "Dono le os contatos" on public.contacts
  for select to authenticated using ((select auth.uid()) = owner_id);
drop policy if exists "Dono cria contato" on public.contacts;
create policy "Dono cria contato" on public.contacts
  for insert to authenticated with check ((select auth.uid()) = owner_id);
drop policy if exists "Dono altera contato" on public.contacts;
create policy "Dono altera contato" on public.contacts
  for update to authenticated
  using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);

drop policy if exists "admin gerencia opt-outs" on public.notification_optouts;
drop policy if exists "admin le opt-outs" on public.notification_optouts;
create policy "admin le opt-outs" on public.notification_optouts
  for select to authenticated using (public.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "admin cria opt-out" on public.notification_optouts;
create policy "admin cria opt-out" on public.notification_optouts
  for insert to authenticated with check (public.has_role((select auth.uid()), 'admin'::public.app_role));
drop policy if exists "admin altera opt-out" on public.notification_optouts;
create policy "admin altera opt-out" on public.notification_optouts
  for update to authenticated
  using (public.has_role((select auth.uid()), 'admin'::public.app_role))
  with check (public.has_role((select auth.uid()), 'admin'::public.app_role));

do $tira$
declare
  v_tabela text;
  v_regra  record;
begin
  foreach v_tabela in array array[
    'active_tracking', 'alert_configurations', 'alerts', 'alerts_sent', 'contacts',
    'driver_approval_queue', 'driver_evaluations', 'driver_incidents', 'driver_locations', 'drivers',
    'email_verifications', 'lalamove_order_replacements', 'lalamove_orders', 'lalamove_status_history',
    'lalamove_stop_proofs', 'lalamove_stops', 'login_attempts', 'notification_optouts',
    'password_reset_tokens', 'webhook_events']
  loop
    continue when to_regclass('public.' || v_tabela) is null;
    for v_regra in
      select polname from pg_policy
       where polrelid = to_regclass('public.' || v_tabela) and polcmd = 'd'
    loop
      execute format('drop policy %I on public.%I', v_regra.polname, v_tabela);
    end loop;
    execute format('revoke delete, truncate on public.%I from public, anon, authenticated', v_tabela);
  end loop;
end
$tira$;

alter table public.contacts drop constraint if exists contacts_owner_id_fkey;
alter table public.contacts add constraint contacts_owner_id_fkey
  foreign key (owner_id) references auth.users(id) on delete restrict;

commit;
