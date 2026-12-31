-- Aplicar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>

BEGIN;

-- Telefone por papel, parte 3: as demais leituras e a mascara.
--
--   * Copia das respostas da Lalamove, configuracao de alerta e evento de webhook: administrador e gerente. As telas
--     delas (`/settings/uapi`, `/alert-configurations`, `/settings`, `/webhooks`, `/slo`, `/system-health`) ja exigem gerente.
--   * Evento de localizacao: quem tem papel. Hoje bastava estar logado.
--   * Conteudo bruto do evento de localizacao e da troca de pedido: so o servidor. Nenhuma tela usa.
--   * Aviso enviado (`alerts_sent`) nao entra aqui: a visao com o destinatario mascarado fica na parte 3
--     (20270110020000), que e a escolha do dono para a mascara.
--   * A mascara reconhece mais formas de escrever o numero, e numero guardado como numero dentro de um json.
--
-- Nenhum registro muda nem e apagado. Rodar de novo da o mesmo resultado. Depende da 20270110020000.
-- Reversao: \i supabase/rollbacks/20270110021000_telefone_por_papel_demais_leituras.sql

-- ---------------------------------------------------------------------------
-- 1. Mascara. Mesma expressao de `supabase/functions/lalamove-api/telefoneRestrito.ts`.
--    Com DDD (e +55 ou 0 na frente), celular sem DDD e fixo sem DDD. Fica de fora periodo de anos ("2024-2025") e data
--    escrita junta ("20261229").
-- ---------------------------------------------------------------------------
-- `mascarar_telefones_json(jsonb)` nao existe em producao nem na main: nasce aqui, antes de qualquer uso (a 012000
-- pode chegar antes desta). `CREATE FUNCTION` basta (so
-- exige o schema) e, embrulhado no `to_regprocedure`, a segunda passada do conferente nao falha com
-- "already exists". Quem cria e o dono, entao so esta migration consegue tira-la.
DO $cria$
BEGIN
  IF to_regprocedure('public.mascarar_telefones_json(jsonb)') IS NULL THEN
    EXECUTE $fn$CREATE FUNCTION public.mascarar_telefones_json(p_valor jsonb)
RETURNS jsonb LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $corpo$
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
$corpo$$fn$;
  END IF;
END
$cria$;
-- Sem EXECUTE, `alerts_sent_operator_view` (security_invoker = false) nao mascara para quem consulta: a tabela de funcao
-- nasce com EXECUTE para PUBLIC, e e a visao que precisa rodar a funcao em nome de quem le. A visao nao devolve o
-- texto cru: ela usa a funcao para mascarar. O anon nao perde acesso a visao, que segue sem policy para ele.
REVOKE ALL ON FUNCTION public.mascarar_telefones_json(jsonb) FROM anon;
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

DROP POLICY IF EXISTS "Authorized roles can view webhook events" ON public.webhook_events;
CREATE POLICY "Authorized roles can view webhook events" ON public.webhook_events FOR SELECT TO authenticated
  USING (public.has_role((SELECT auth.uid()), 'admin'::public.app_role) OR public.has_role((SELECT auth.uid()), 'manager'::public.app_role));

DROP POLICY IF EXISTS order_geo_events_read ON public.order_geo_events;
CREATE POLICY order_geo_events_read ON public.order_geo_events FOR SELECT TO authenticated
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

COMMIT;
