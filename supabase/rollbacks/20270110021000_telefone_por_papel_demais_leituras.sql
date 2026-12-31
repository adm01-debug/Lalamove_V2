-- Aplicar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>
-- (o DO das conferencias e recusa de verdade: sem transacao o psql seguiria e executaria os DROP seguintes)

BEGIN;

-- Volta da 20270110021000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- So para emergencia, com decisao do dono: devolve a leitura e a mascara como a 20270110012000 deixou.
-- A 014000 nao recria `mascarar_telefones`: ela so ajusta a permissao, e o corpo em producao nao muda.
-- Conferido lendo o prosrc no banco de producao: o regex e o de UMA linha,
-- sem o grupo de DDD e sem o ramo de fixo. Gravar o da 010000 aqui devolveria um corpo diferente do original.
-- Sem EXECUTE, `alerts_sent_operator_view` (security_invoker = false) nao mascara para quem consulta: a tabela de
-- funcao nasce com EXECUTE para PUBLIC. A visao nao devolve o texto cru, ela usa a funcao para mascarar.
REVOKE ALL ON FUNCTION public.mascarar_telefones_json(jsonb) FROM anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones_json(jsonb) TO authenticated, service_role;
DROP POLICY IF EXISTS "gerencia le snapshot uapi" ON public.lalamove_uapi_snapshot;
DROP POLICY IF EXISTS "equipe le snapshot uapi" ON public.lalamove_uapi_snapshot;
CREATE POLICY "equipe le snapshot uapi" ON public.lalamove_uapi_snapshot FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'operator'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Viewers can view alert configs" ON public.alert_configurations;
CREATE POLICY "Viewers can view alert configs" ON public.alert_configurations FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'viewer'::public.app_role));
DROP POLICY IF EXISTS "Authorized roles can view webhook events" ON public.webhook_events;
CREATE POLICY "Authorized roles can view webhook events" ON public.webhook_events FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'viewer'::public.app_role));
DROP POLICY IF EXISTS order_geo_events_read ON public.order_geo_events;
CREATE POLICY order_geo_events_read ON public.order_geo_events FOR SELECT TO public USING ((SELECT auth.role()) = 'authenticated'::text);

-- A visao chama a funcao; sai antes do DROP da funcao, senao o desfazer para no meio.
DROP VIEW IF EXISTS public.alerts_sent_operator_view;
-- O REVOKE da tabela tira junto a permissao por coluna que a subida deu.
REVOKE SELECT ON public.order_geo_events, public.lalamove_order_replacements FROM authenticated;
GRANT SELECT ON public.order_geo_events, public.lalamove_order_replacements TO authenticated;

-- O corpo da `mascarar_telefones(text)` nao muda na ida: a 014000 so mexe na permissao. A volta grava o
-- corpo real de producao (regex de UMA linha, do 009000) e devolve a permissao que a main tinha.
-- Gravar o da 010000 aqui devolveria um corpo diferente do que esta no ar.
-- O corpo da `mascarar_telefones(text)` nao muda na ida: a 014000 so mexe na permissao. Nada a fazer aqui, e
-- recriar a funcao na volta daria um corpo diferente do que esta em producao. So confere que ela existe.
DO $$
BEGIN
  IF to_regprocedure('public.mascarar_telefones(text)') IS NULL THEN
    RAISE EXCEPTION 'a volta nao encontrou mascarar_telefones(text)';
  END IF;
END
$$;

COMMIT;
