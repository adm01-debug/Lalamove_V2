-- Volta da 20270110014000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- So para emergencia, com decisao do dono: devolve a leitura e a mascara como a 20270110012000 deixou.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(?:(?:\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}|9\d{4}[\s.-]?\d{4}|[2-5]\d{3}-\d{4})(?!\d)',
           '***RESTRITO***', 'g');
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.mascarar_telefones_json(p_valor jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
BEGIN
  RETURN CASE jsonb_typeof(p_valor)
    WHEN 'object' THEN (
      SELECT COALESCE(jsonb_object_agg(e.chave, CASE
               WHEN e.chave ~* '(phone|telefone|celular|whats)' AND jsonb_typeof(e.valor) IN ('string', 'number')
               THEN to_jsonb('***RESTRITO***'::text) ELSE public.mascarar_telefones_json(e.valor) END), '{}'::jsonb)
        FROM jsonb_each(p_valor) e(chave, valor))
    WHEN 'array' THEN (
      SELECT COALESCE(jsonb_agg(public.mascarar_telefones_json(e.valor) ORDER BY e.n), '[]'::jsonb)
        FROM jsonb_array_elements(p_valor) WITH ORDINALITY e(valor, n))
    WHEN 'string' THEN to_jsonb(public.mascarar_telefones(p_valor #>> '{}'))
    ELSE p_valor
  END;
END;
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones_json(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones_json(jsonb) TO authenticated, service_role;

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
