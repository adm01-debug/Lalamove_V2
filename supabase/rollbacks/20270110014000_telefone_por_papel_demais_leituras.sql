-- Volta da 20270110014000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- So para emergencia, com decisao do dono: devolve a leitura e a mascara como a 20270110012000 deixou.
-- A 014000 nao recria `mascarar_telefones`: ela so ajusta a permissao, e o corpo em producao nao muda.
-- Conferido lendo o prosrc no banco de producao: o regex e o de UMA linha,
-- sem o grupo de DDD e sem o ramo de fixo. Gravar o da 010000 aqui devolveria um corpo diferente do original.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

-- `mascarar_telefones_json` nasce na 014000: a volta a tira. O bloco falha em vez de deixar o corpo da
-- migration no ar, que seria o mesmo que nao desfazer.
DO $do$
DECLARE
  v_dono text;
BEGIN
  IF to_regprocedure('public.mascarar_telefones_json(jsonb)') IS NOT NULL THEN
    SELECT pg_get_userbyid(p.proowner) INTO v_dono
      FROM pg_proc p WHERE p.oid = to_regprocedure('public.mascarar_telefones_json(jsonb)');
    EXECUTE format('SET LOCAL ROLE %I', v_dono);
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

-- A 014000 recria `mascarar_telefones(text)` com regex novo e o CREATE OR REPLACE nao guarda o
-- corpo anterior. O corpo anterior e o da 010000 (20270110009000), conferido byte a byte contra o
-- que esta em producao (mesmo md5 do prosrc). A volta o devolve identico, com a permissao junto.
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

-- A migration criou as duas funcoes de mascaramento de JSON e a volta nao as tirava: ficavam sobras.
-- So dropa o que a migration criou. `mascarar_telefones(text)` fica: `drivers_safe_view` e
-- `orders_operator_view` (as duas da main) dependem dela e o DROP derrubava a volta inteira com
-- `cannot drop function ... other objects depend on it`, deixando o banco num estado misto.
DROP FUNCTION IF EXISTS public.mascarar_telefones_json(jsonb);

DO $$
BEGIN
  IF to_regprocedure('public.mascarar_telefones_json(jsonb)') IS NOT NULL THEN
    RAISE EXCEPTION 'a volta nao tirou as funcoes de mascaramento';
  END IF;
END
$$;
