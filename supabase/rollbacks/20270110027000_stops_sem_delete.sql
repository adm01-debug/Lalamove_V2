-- Reversao de 20270110027000_stops_sem_delete.sql.
-- Devolve o estado de antes da migration. A regra da E167 continua: nada volta a ser apagavel.
-- O DELETE de parada (policy "Admins can delete stops") NAO e recriado — a propria 20261231123000
-- ja avisava "nao se recria DELETE sem pedido do dono", e o apagamento de parada e exatamente o que
-- a E167 retirou. Retomar o apagar, se o dono pedir, e recriar a policy a mao:
--
--   create policy "Admins can delete stops" on public.lalamove_stops
--     for delete to authenticated
--     using (public.has_role(auth.uid(), 'admin') and public.current_aal2());
--
-- O que o desfazer confere, para nao dizer "revertido" com o banco diferente do esperado: ninguem
-- voltou a poder apagar e a correcao de parada continua de pe.
begin;

do $conf$ begin
  if exists (
    select 1 from pg_policy
     where polrelid in ('public.lalamove_orders'::regclass,
                        'public.drivers'::regclass,
                        'public.lalamove_stops'::regclass)
       and polcmd = 'd'
  ) then
    raise exception 'E167: desfazer recusado: ha policy de DELETE por papel nas tabelas de pessoa; guarde o motivo antes';
  end if;
  if not exists (
    select 1 from pg_policy
     where polrelid = 'public.lalamove_stops'::regclass and polname = 'Managers can update stops'
  ) then
    raise exception 'E167: desfazer recusado: "Managers can update stops" nao existe; a correcao de parada esta fora do ar';
  end if;
end $conf$;

commit;