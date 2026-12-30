-- Volta da 20270110014000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- So para emergencia, com decisao do dono: devolve a leitura e a mascara como a 20270110012000 deixou.
-- A 014000 nao recria `mascarar_telefones`: ela so ajusta a permissao, e o corpo em producao nao muda.
-- Conferido lendo o prosrc no banco de producao: o regex e o de UMA linha,
-- sem o grupo de DDD e sem o ramo de fixo. Gravar o da 010000 aqui devolveria um corpo diferente do original.
-- `mascarar_telefones_json` nasce aqui: a volta a tira. `SET LOCAL ROLE` troca para o dono da funcao antes do
-- DROP, porque quem aplica (postgres) pode nao ser o dono (no ensaio a funcao nasce de supabase_admin).
DO $do$
DECLARE
  v_dono text;
BEGIN
  IF to_regprocedure('public.mascarar_telefones_json(jsonb)') IS NOT NULL THEN
    SELECT pg_get_userbyid(p.proowner) INTO v_dono
      FROM pg_proc p WHERE p.oid = to_regprocedure('public.mascarar_telefones_json(jsonb)');
    IF v_dono <> current_user THEN EXECUTE format('SET LOCAL ROLE %I', v_dono); END IF;
    EXECUTE 'DROP FUNCTION public.mascarar_telefones_json(jsonb)';
    EXECUTE 'RESET ROLE';
  END IF;
  IF to_regprocedure('public.mascarar_telefones_json(jsonb)') IS NOT NULL THEN
    RAISE EXCEPTION 'a volta da 014000 nao conseguiu tirar mascarar_telefones_json';
  END IF;
END
$do$;
DROP POLICY IF EXISTS "gerencia le snapshot uapi" ON public.lalamove_uapi_snapshot;
DROP POLICY IF EXISTS "equipe le snapshot uapi" ON public.lalamove_uapi_snapshot;
CREATE POLICY "equipe le snapshot uapi" ON public.lalamove_uapi_snapshot FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'operator'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'admin'::public.app_role));
DROP POLICY IF EXISTS "Viewers can view alert configs" ON public.alert_configurations;
CREATE POLICY "Viewers can view alert configs" ON public.alert_configurations FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'viewer'::public.app_role));
ALTER POLICY "Authorized roles can view webhook events" ON public.webhook_events
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'viewer'::public.app_role));
ALTER POLICY order_geo_events_read ON public.order_geo_events TO public USING ((SELECT auth.role()) = 'authenticated'::text);
-- O REVOKE da tabela tira junto a permissao por coluna que a subida deu.
REVOKE SELECT ON public.order_geo_events, public.lalamove_order_replacements FROM authenticated;
GRANT SELECT ON public.order_geo_events, public.lalamove_order_replacements TO authenticated;
DROP VIEW IF EXISTS public.alerts_sent_operator_view;

-- O corpo da `mascarar_telefones(text)` nao muda na ida: a 014000 so mexe na permissao. A volta grava o
-- corpo real de producao (regex de UMA linha, do 009000) e devolve a permissao que a main tinha.
-- Gravar o da 010000 aqui devolveria um corpo diferente do que esta no ar.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

DO $$
BEGIN
  IF to_regprocedure('public.mascarar_telefones(text)') IS NULL THEN
    RAISE EXCEPTION 'a volta nao devolveu mascarar_telefones(text)';
  END IF;
END
$$;

