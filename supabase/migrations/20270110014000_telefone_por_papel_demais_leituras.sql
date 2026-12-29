-- Telefone por papel, parte 3: as demais leituras e a mascara.
--
--   * Copia das respostas da Lalamove, configuracao de alerta e evento de webhook: administrador e gerente. As telas
--     delas (`/settings/uapi`, `/alert-configurations`, `/settings`, `/webhooks`, `/slo`, `/system-health`) ja exigem gerente.
--   * Evento de localizacao: quem tem papel. Hoje bastava estar logado.
--   * Conteudo bruto do evento de localizacao e da troca de pedido: so o servidor. Nenhuma tela usa.
--   * Aviso enviado: visao com o destinatario mascarado abaixo de gerente, para a tela do historico.
--   * A mascara reconhece mais formas de escrever o numero, e numero guardado como numero dentro de um json.
--
-- Nenhum registro muda nem e apagado. Rodar de novo da o mesmo resultado. Depende da 20270110012000.
-- Reversao: \i supabase/rollbacks/20270110014000_telefone_por_papel_demais_leituras.sql

-- ---------------------------------------------------------------------------
-- 1. Mascara. Mesma expressao de `supabase/functions/lalamove-api/telefoneRestrito.ts`.
--    Com DDD (e +55 ou 0 na frente), celular sem DDD e fixo sem DDD. Fica de fora periodo de anos ("2024-2025") e data
--    escrita junta ("20261229").
-- ---------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(?:(?:\+?55[\s.\u00a0\u2010-\u2015-]{0,2})?\(?0?\d{2}\)?[\s.\u00a0\u2010-\u2015-]{0,3}9?[\s.\u00a0\u2010-\u2015-]?\d{4}[\s.\u00a0\u2010-\u2015-]{0,3}\d{4}'
           || '|9[\s.\u00a0\u2010-\u2015-]?\d{4}[\s.\u00a0\u2010-\u2015-]{0,3}\d{4}'
           || '|(?!(?:19|20)\d{2}[\s.\u00a0\u2010-\u2015-]{0,3}(?:19|20)\d{2}(?!\d))(?!20\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])(?!\d))[2-5]\d{3}[\s.\u00a0\u2010-\u2015-]{0,3}\d{4})(?!\d)',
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
    -- Numero inteiro com cara de telefone brasileiro: DDD e celular (9...) ou fixo (2 a 5...), com ou sem 55.
    WHEN 'number' THEN CASE WHEN (p_valor #>> '{}') ~ '^(55)?[1-9]\d(9\d{8}|[2-5]\d{7})$'
                       THEN to_jsonb('***RESTRITO***'::text) ELSE p_valor END
    ELSE p_valor
  END;
END;
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones_json(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones_json(jsonb) TO authenticated, service_role;

-- ---------------------------------------------------------------------------
-- 2. Quem le cada tabela
-- ---------------------------------------------------------------------------
DROP POLICY IF EXISTS "equipe le snapshot uapi" ON public.lalamove_uapi_snapshot;
DROP POLICY IF EXISTS "gerencia le snapshot uapi" ON public.lalamove_uapi_snapshot;
CREATE POLICY "gerencia le snapshot uapi" ON public.lalamove_uapi_snapshot FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role));

-- Administrador e gerente continuam pela regra que ja existe.
DROP POLICY IF EXISTS "Viewers can view alert configs" ON public.alert_configurations;

ALTER POLICY "Authorized roles can view webhook events" ON public.webhook_events
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role));

ALTER POLICY order_geo_events_read ON public.order_geo_events TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role)
      OR public.has_role((SELECT auth.uid()), 'operator'::public.app_role) OR public.has_role((SELECT auth.uid()), 'viewer'::public.app_role));

-- ---------------------------------------------------------------------------
-- 3. Conteudo bruto: so o servidor
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  alvo record;
  cols text;
BEGIN
  FOR alvo IN SELECT * FROM (VALUES ('order_geo_events', 'payload'), ('lalamove_order_replacements', 'raw_payload')) AS t(tabela, bruto) LOOP
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum) INTO cols FROM pg_attribute
     WHERE attrelid = ('public.' || alvo.tabela)::regclass AND attnum > 0 AND NOT attisdropped AND attname <> alvo.bruto;
    EXECUTE format('REVOKE SELECT ON public.%I FROM anon, authenticated', alvo.tabela);
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, alvo.tabela);
    IF has_column_privilege('authenticated', 'public.' || alvo.tabela, alvo.bruto, 'SELECT')
       OR NOT has_column_privilege('authenticated', 'public.' || alvo.tabela, 'id', 'SELECT')
       OR NOT has_table_privilege('service_role', 'public.' || alvo.tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: leitura fora do esperado', alvo.tabela;
    END IF;
  END LOOP;
END
$$;

-- ---------------------------------------------------------------------------
-- 4. Aviso enviado, para a tela do historico
-- ---------------------------------------------------------------------------
CREATE OR REPLACE VIEW public.alerts_sent_operator_view WITH (security_invoker = false) AS
 SELECT s.id, s.alert_id, s.channel,
        CASE
          WHEN s.recipient IS NULL THEN NULL
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.recipient
          ELSE '***RESTRITO***'::text
        END AS recipient,
        s.status, s.sent_at,
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.error_message
          ELSE public.mascarar_telefones(s.error_message)
        END AS error_message,
        CASE
          WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN s.metadata
          ELSE public.mascarar_telefones_json(s.metadata)
        END AS metadata,
        s.created_at, s.delivered_at, s.retry_count
   FROM public.alerts_sent s
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role);
COMMENT ON VIEW public.alerts_sent_operator_view IS
  'Avisos enviados para as telas; destinatario inteiro so para administrador e gerente. Manter security_invoker = false.';
REVOKE ALL ON public.alerts_sent_operator_view FROM anon, authenticated;
GRANT SELECT ON public.alerts_sent_operator_view TO authenticated;
