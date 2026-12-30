-- Volta da 20270110012000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- So para emergencia, com decisao do dono: devolve a leitura como estava em 29/12/2026.
DO $$
DECLARE
  alvo record;
BEGIN
  FOR alvo IN SELECT * FROM (VALUES
    ('ext_empresas',        'Cadastros externos: leitura autenticada'),
    ('ext_contatos',        'Contatos externos: leitura autenticada'),
    ('ext_fornecedores',    'Fornecedores externos: leitura autenticada'),
    ('ext_transportadoras', 'Transportadoras externas: leitura autenticada'),
    ('ext_colaboradores',   'Colaboradores externos: leitura autenticada'),
    ('ext_cargos',          'Cargos externos: leitura autenticada'),
    ('ext_departamentos',   'Departamentos externos: leitura autenticada')
  ) AS t(tabela, regra) LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', 'Cadastros externos: administrador e gerente leem', alvo.tabela);
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', alvo.regra, alvo.tabela);
    EXECUTE format('CREATE POLICY %I ON public.%I FOR SELECT TO authenticated USING (true)', alvo.regra, alvo.tabela);
    -- So leitura. O `GRANT ALL` que estava aqui devolvia INSERT/UPDATE/DELETE/TRUNCATE nos cadastros
    -- externos para qualquer usuario logado: escrita que a producao nunca deveria ter (quem grava e so a
    -- sincronizacao, com chave de servico). A volta desfaz a regra de leitura, nao o furo de escrita.
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', alvo.tabela);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', alvo.tabela);
  END LOOP;
END
$$;
GRANT SELECT ON public.vw_cadastros_externos, public.vw_colaboradores TO authenticated;

-- Leitura das tabelas base que esta migration liberou. Desfaz antes das visoes voltarem a rodar como o
-- dono. O ACL por coluna que existia antes continua intacto: nao se recria aqui.
REVOKE SELECT ON public.drivers, public.lalamove_orders FROM authenticated;

CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

-- `mascarar_telefones_json` nasce na 012000 (nao existe em producao): a volta a tira, e falha em vez de
-- deixar o corpo da migration no ar, que seria o mesmo que nao desfazer.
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
    RAISE EXCEPTION 'a volta da 012000 nao conseguiu tirar mascarar_telefones_json';
  END IF;
END
$do$;

CREATE OR REPLACE VIEW public.drivers_safe_view WITH (security_invoker = false) AS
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
    blacklist_reason,
    whitelisted,
    notes,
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

CREATE OR REPLACE VIEW public.orders_operator_view WITH (security_invoker = false) AS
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
    internal_notes,
    custom_rating,
    quotation_id,
    pickup_latitude,
    pickup_longitude,
    delivery_latitude,
    delivery_longitude,
    metadata,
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
DROP FUNCTION IF EXISTS public.mascarar_telefones_json(jsonb);

-- A volta nao pode reabrir escrita nem devolver leitura a anon. Mede depois de desfazer.
DO $$
DECLARE
  tabela text;
BEGIN
  FOREACH tabela IN ARRAY ARRAY['ext_empresas','ext_contatos','ext_fornecedores','ext_transportadoras',
                                'ext_colaboradores','ext_cargos','ext_departamentos',
                                'vw_cadastros_externos','vw_colaboradores'] LOOP
    IF has_table_privilege('authenticated', 'public.' || tabela,
                           'INSERT,UPDATE,DELETE,TRUNCATE') THEN
      RAISE EXCEPTION '%: a volta reabriu escrita para authenticated', tabela;
    END IF;
    IF has_table_privilege('anon', 'public.' || tabela, 'SELECT') THEN
      RAISE EXCEPTION '%: a volta devolveu leitura a anon', tabela;
    END IF;
  END LOOP;
END
$$;
