-- E167, fecho do recado do coordenador (mural 12963): "depois de retirar o DELETE restante".
-- Medido em producao (somente leitura, 01/01/2027): lalamove_stops e a UNICA das tres tabelas de
-- pessoa que ainda aceitava apagar por papel. A policy "Admins can delete stops" (re)criada pela
-- 20261231123000 dava DELETE a admin em segundo fator; lalamove_orders e drivers ja estavam sem
-- DELETE desde a 20261230140000 (arquivamento no lugar do apagamento).
--
-- O que a migration faz: retira a policy de DELETE e nao mexe em mais nada. Nada e apagado,
-- nenhuma coluna muda e nenhuma linha existente e tocada. Rodar de novo da o mesmo resultado.
--
-- A parada continua podendo ser corrigida pela tela (UPDATE de gerencia em segundo fator) e a
-- API continua inserindo parada (INSERT por operador). O que deixa de existir e apagar.
--
-- Dependencia: nasce depois da 20270110026100 (leitura de stops por coluna) e nao depende dela:
-- a leitura de "contact_phone" e tratada la, aqui so a escrita de DELETE sai.
--
-- Fecho do replay do zero (conferido em Postgres descartavel, 01/01/2027): a 20261230140000,
-- que derruba o DELETE de pedido e motorista, roda ANTES da 20261231123000, que recria as tres
-- policies de DELETE (pedido, motorista e parada) com segundo fator. Numa base migrada pela
-- ordem, por isso, a de pedido e a de motorista voltavam a existir. Por isso esta migration
-- derruba as tres: a de parada e a novidade pedida no mural 12963; as outras duas sao as que a
-- 20261231123000 ressuscita. Em producao a de pedido e a de motorista ja nao existiam, entao
-- o DROP nao muda nada la.
--
-- Reversao: supabase/rollbacks/20270101120000_stops_sem_delete.sql

begin;

DROP POLICY IF EXISTS "Admins can delete stops"   ON public.lalamove_stops;
DROP POLICY IF EXISTS "Managers can delete orders" ON public.lalamove_orders;
DROP POLICY IF EXISTS "Admins can delete drivers"  ON public.drivers;

-- Conferencia: nenhuma das tres tabelas de pessoa pode ter policy de DELETE por papel, e a
-- escrita que a tela usa (UPDATE de parada por gerencia) tem de continuar de pe.
do $conf$ begin
  if exists (
    select 1 from pg_policy
     where polrelid in ('public.lalamove_orders'::regclass,
                        'public.drivers'::regclass,
                        'public.lalamove_stops'::regclass)
       and polcmd = 'd'
  ) then
    raise exception 'E167: ainda existe policy de DELETE em lalamove_orders, drivers ou lalamove_stops';
  end if;
  if not exists (
    select 1 from pg_policy
     where polrelid = 'public.lalamove_stops'::regclass
       and polcmd = 'w'
       and polname = 'Managers can update stops'
  ) then
    raise exception 'E167: "Managers can update stops" sumiu; a tela perdeu a correcao de parada';
  end if;
end $conf$;

commit;