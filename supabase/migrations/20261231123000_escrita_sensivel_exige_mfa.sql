-- E166: a acao sensivel passa a exigir papel E segundo fator.
--
-- Antes: cancelar/editar pedido e cadastrar/mexer em motorista checavam so o
-- papel. Quem entrasse com a senha (primeiro fator) ja conseguia cancelar um
-- pedido pago ou apagar um motorista. As telas de administracao ja exigem o
-- segundo fator (route-config.ts, ROTAS_ADMIN/ROTAS_COM_MFA) e as RPCs admin_*
-- ja checam current_aal2(); as policies de escrita dessas tres tabelas nao.
--
-- Regra unica: escrita sensivel = papel + current_aal2(). Leitura nao muda
-- aqui (as visoes mascaradas tem PR propria). O service_role continua passando
-- porque as edges e os cron rodam com ele, e ele ja e privilegio.
--
-- Reversao: desfaz a E166 e devolve as policies de escrita so por papel (sem segundo
-- fator), como estavam antes. Os nomes abaixo sao os que a migration substitui.
--   drop policy if exists "Operators can update orders" on public.lalamove_orders; recriar com USING/WITH CHECK por papel.
--   drop policy if exists "Managers can delete orders" on public.lalamove_orders; recriar com USING/WITH CHECK por papel.
--   drop policy if exists "Managers can insert drivers" on public.drivers; recriar com USING/WITH CHECK por papel.
--   drop policy if exists "Managers can update drivers" on public.drivers; recriar com USING/WITH CHECK por papel.
--   drop policy if exists "Admins can delete drivers" on public.drivers; recriar com USING/WITH CHECK por papel.
--   drop policy if exists "Managers can update stops" on public.lalamove_stops; recriar com USING/WITH CHECK por papel.
--   drop policy if exists "Admins can delete stops" on public.lalamove_stops; recriar com USING/WITH CHECK por papel.
-- (o SQL completo de volta esta no historico; nao se recria DELETE sem pedido do dono)
--
-- Idempotente: drop + create das mesmas policies; o bloco final aborta se
-- alguma escrita sensivel ficar sem o segundo fator.

begin;

-- 1) Pedido: cancelar/editar (UPDATE) e apagar (DELETE).
drop policy if exists "Operators can update orders" on public.lalamove_orders;
create policy "Operators can update orders"
  on public.lalamove_orders for update
  to authenticated
  using (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager')
      or public.has_role(auth.uid(), 'operator'))
    and public.current_aal2()
  )
  with check (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager')
      or public.has_role(auth.uid(), 'operator'))
    and public.current_aal2()
  );

drop policy if exists "Managers can delete orders" on public.lalamove_orders;
create policy "Managers can delete orders"
  on public.lalamove_orders for delete
  to authenticated
  using (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager'))
    and public.current_aal2()
  );

-- 2) Motorista: cadastrar, editar e apagar.
drop policy if exists "Managers can insert drivers" on public.drivers;
create policy "Managers can insert drivers"
  on public.drivers for insert
  to authenticated
  with check (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager'))
    and public.current_aal2()
  );

drop policy if exists "Managers can update drivers" on public.drivers;
create policy "Managers can update drivers"
  on public.drivers for update
  to authenticated
  using (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager'))
    and public.current_aal2()
  )
  with check (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager'))
    and public.current_aal2()
  );

drop policy if exists "Admins can delete drivers" on public.drivers;
create policy "Admins can delete drivers"
  on public.drivers for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin') and public.current_aal2());

-- 3) Parada: editar e apagar (a criacao da parada acompanha o pedido e fica
--    com o papel, sem segundo fator, para o despacho nao travar).
drop policy if exists "Managers can update stops" on public.lalamove_stops;
create policy "Managers can update stops"
  on public.lalamove_stops for update
  to authenticated
  using (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager'))
    and public.current_aal2()
  )
  with check (
    (public.has_role(auth.uid(), 'admin') or public.has_role(auth.uid(), 'manager'))
    and public.current_aal2()
  );

drop policy if exists "Admins can delete stops" on public.lalamove_stops;
create policy "Admins can delete stops"
  on public.lalamove_stops for delete
  to authenticated
  using (public.has_role(auth.uid(), 'admin') and public.current_aal2());

-- 4) Conferencia: nenhuma escrita sensivel pode ficar sem o segundo fator.
do $ck$
declare
  v_sem int;
begin
  select count(*) into v_sem
    from pg_policies
   where schemaname = 'public'
     and (
       (tablename = 'lalamove_orders' and cmd in ('UPDATE', 'DELETE'))
       or (tablename = 'drivers' and cmd in ('INSERT', 'UPDATE', 'DELETE'))
       or (tablename = 'lalamove_stops' and cmd in ('UPDATE', 'DELETE'))
     )
     and coalesce(qual, '') || coalesce(with_check, '') not ilike '%current_aal2%';
  if v_sem > 0 then
    raise exception 'E166: % policy(s) de escrita sensivel sem segundo fator', v_sem;
  end if;
  raise notice 'E166: escrita sensivel exige papel e segundo fator';
end
$ck$;

commit;
