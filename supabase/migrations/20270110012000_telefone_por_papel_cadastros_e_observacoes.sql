-- Telefone por papel, parte 1: cadastros externos e observacoes.
--
--   * Cadastros externos (`ext_*`) e as visoes deles: administrador e gerente, com segundo fator, como a tela
--     `/external-data` e a funcao `external-companies` ja exigem. As telas leem pela funcao, que nao muda.
--   * Observacao do motorista e do pedido, nas visoes que as telas usam: abaixo de gerente, o numero digitado no texto
--     sai mascarado, como ja sai na observacao da parada.
--
-- Nenhum dado muda. Rodar de novo da o mesmo resultado.
-- Reversao: \i supabase/rollbacks/20270110012000_telefone_por_papel_cadastros_e_observacoes.sql

DO $$
DECLARE
  tabela text;
  antiga record;
  regra constant text := 'Cadastros externos: administrador e gerente leem';
BEGIN
  FOREACH tabela IN ARRAY ARRAY[
    'ext_empresas', 'ext_contatos', 'ext_fornecedores', 'ext_transportadoras',
    'ext_colaboradores', 'ext_cargos', 'ext_departamentos'
  ] LOOP
    FOR antiga IN
      SELECT policyname FROM pg_policies WHERE schemaname = 'public' AND tablename = tabela
    LOOP
      EXECUTE format('DROP POLICY %I ON public.%I', antiga.policyname, tabela);
    END LOOP;

    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', tabela);
    EXECUTE format(
      'CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING ('
      || '(SELECT public.current_aal2()) AND ('
      || 'public.has_role((SELECT auth.uid()), ''admin''::public.app_role) OR '
      || 'public.has_role((SELECT auth.uid()), ''manager''::public.app_role)))',
      regra, tabela);

    -- Quem grava e so a sincronizacao, com chave de servico.
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', tabela);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', tabela);

    -- Confere na mesma transacao: qualquer sobra desfaz tudo.
    IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'public' AND tablename = tabela) <> 1
       OR has_table_privilege('authenticated', 'public.' || tabela, 'INSERT, UPDATE, DELETE, TRUNCATE')
       OR has_table_privilege('anon', 'public.' || tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: regra de leitura fora do esperado', tabela;
    END IF;
    IF NOT (has_table_privilege('service_role', 'public.' || tabela, 'SELECT')
            AND has_table_privilege('service_role', 'public.' || tabela, 'INSERT')
            AND has_table_privilege('service_role', 'public.' || tabela, 'UPDATE')) THEN
      RAISE EXCEPTION '%: a sincronizacao perdeu acesso', tabela;
    END IF;
  END LOOP;
END
$$;

REVOKE ALL ON public.vw_cadastros_externos, public.vw_colaboradores FROM anon, authenticated;
GRANT SELECT ON public.vw_cadastros_externos, public.vw_colaboradores TO authenticated;

-- Sem security_invoker as visoes liam a base como o dono. Com true quem consulta precisa do SELECT da
-- tabela base, senao a tela para para todos com `permission denied for table` (42501). Medido nas cinco
-- personas antes e depois desta migration (ver cabecalho).
DO $$
DECLARE
  tabela text;
  tinha_escrita boolean;
BEGIN
  FOREACH tabela IN ARRAY ARRAY['drivers', 'lalamove_orders'] LOOP
    IF to_regclass('public.' || tabela) IS NULL THEN
      RAISE EXCEPTION 'falta a tabela public.%', tabela;
    END IF;

    tinha_escrita := has_table_privilege('authenticated', 'public.' || tabela,
                                         'INSERT, UPDATE, DELETE, TRUNCATE');

    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', tabela);

    IF NOT has_table_privilege('authenticated', 'public.' || tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: authenticated ficou sem leitura da base', tabela;
    END IF;
    IF NOT tinha_escrita AND has_table_privilege('authenticated', 'public.' || tabela,
                                                 'INSERT, UPDATE, DELETE, TRUNCATE') THEN
      RAISE EXCEPTION '%: a migration liberou escrita nova', tabela;
    END IF;
    IF has_table_privilege('anon', 'public.' || tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: anon passou a ler a base', tabela;
    END IF;
  END LOOP;
END
$$;

-- Numero em texto livre. Alem do numero com DDD, o celular e o fixo escritos sem DDD.
-- `mascarar_telefones(text)` ja existe em producao (a 009000 a criou): recriar dava "already exists with
-- same argument types" e o conferente manda nao mexer no corpo dela. A 012000 so ajusta a permissao.
-- `mascarar_telefones_json(jsonb)` nasce aqui: por isso `CREATE FUNCTION`, que exige so o schema, e nao o
-- `CREATE OR REPLACE`, que exige ser o dono da funcao.
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

-- O mesmo dentro de um json: campo com nome de telefone sai inteiro; os outros textos passam pela funcao de cima.
-- `mascarar_telefones_json(jsonb)` nasce aqui, e nao na 014000: esta e a primeira que escreve nela, e quem
-- escreve primeiro e o dono. A 014000 so a usa. `CREATE OR REPLACE` nao serve (exige ser o dono); o `DO` com
-- `to_regprocedure` faz a segunda passada do conferente nao falhar com "already exists".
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
REVOKE ALL ON FUNCTION public.mascarar_telefones_json(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones_json(jsonb) TO authenticated, service_role;

CREATE OR REPLACE VIEW public.drivers_safe_view WITH (security_invoker = true) AS
 SELECT id,
    name,
    vehicle_type,
    status,
    rating,
    risk_score,
    risk_level,
    total_deliveries,
    completed_deliveries,
    failed_deliveries,
    cancelled_deliveries,
    success_rate,
    failure_rate,
    avg_delay_minutes,
    lalamove_id,
    vehicle_plate,
    photo_url,
    blacklisted,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN blacklist_reason
            ELSE public.mascarar_telefones(blacklist_reason)
        END AS blacklist_reason,
    whitelisted,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN notes
            ELSE public.mascarar_telefones(notes)
        END AS notes,
    last_active_at,
    last_delivery_at,
    last_evaluated_at,
    first_seen_at,
    external_rating,
    external_success_rate,
    external_total_deliveries,
    risk_reasons,
    created_at,
    updated_at,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN phone
            ELSE '***RESTRITO***'::text
        END AS phone
   FROM drivers
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role);

CREATE OR REPLACE VIEW public.orders_operator_view WITH (security_invoker = true) AS
 SELECT id,
    lalamove_id,
    status,
    pickup_address,
    delivery_address,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN customer_phone
            ELSE '***RESTRITO***'::text
        END AS customer_phone,
    customer_name,
    vehicle_type,
    total_cost,
    currency,
    scheduled_at,
    estimated_delivery,
    actual_delivery,
    driver_id,
    is_urgent,
    outcome,
    delay_minutes,
    duration_minutes,
    distance_meters,
    tags,
    department,
    cost_center,
    internal_status,
    internal_order_id,
    share_link,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN internal_notes
            ELSE public.mascarar_telefones(internal_notes)
        END AS internal_notes,
    custom_rating,
    quotation_id,
    pickup_latitude,
    pickup_longitude,
    delivery_latitude,
    delivery_longitude,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN metadata
            ELSE public.mascarar_telefones_json(metadata)
        END AS metadata,
    created_at,
    updated_at,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN driver_phone
            ELSE '***RESTRITO***'::text
        END AS driver_phone,
        CASE
            WHEN has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) THEN pickup_contact_phone
            ELSE '***RESTRITO***'::text
        END AS pickup_contact_phone
   FROM lalamove_orders
  WHERE has_role(auth.uid(), 'admin'::app_role) OR has_role(auth.uid(), 'manager'::app_role) OR has_role(auth.uid(), 'operator'::app_role) OR has_role(auth.uid(), 'viewer'::app_role);

-- `security_invoker = true` e obrigatorio: o padrao do Postgres (`false`) faz a visao rodar como o dono e ignorar o
-- RLS da tabela. Medido em banco descartavel: com `false`, usuario sem papel nenhum lia os pedidos pela visao
-- (2 de 2) e nenhum pela tabela (0 de 2) -- vazamento total. Com `true`, quem tem papel le os mesmos registros e
-- telefone inteiro para administrador e gerente, e quem nao tem papel le zero. A coluna nao se perde: `authenticated`
-- tem SELECT em todas as colunas de `lalamove_orders` e de `drivers`.
COMMENT ON VIEW public.drivers_safe_view IS 'Motoristas para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = true.';
COMMENT ON VIEW public.orders_operator_view IS 'Pedidos para as telas; telefone inteiro so para administrador e gerente. Manter security_invoker = true.';
