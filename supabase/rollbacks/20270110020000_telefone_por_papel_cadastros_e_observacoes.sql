-- Volta da 20270110020000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- So para emergencia, com decisao do dono: devolve a leitura como estava antes da 20270110020000.
-- Usar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>
BEGIN;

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
    -- A regra da equipe e a antiga existem ao mesmo tempo depois da volta, como antes da migration: a antiga
    -- e que libera a coluna de drivers na consulta que a main ja fazia.
    EXECUTE format('DROP POLICY IF EXISTS %I ON public.%I', alvo.regra, alvo.tabela);
    EXECUTE format('REVOKE ALL ON public.%I FROM anon, authenticated', alvo.tabela);
    EXECUTE format('GRANT SELECT ON public.%I TO authenticated', alvo.tabela);
  END LOOP;
END
$$;
GRANT SELECT ON public.vw_cadastros_externos, public.vw_colaboradores TO authenticated;

-- Leitura das tabelas base que esta migration liberou. Desfaz antes das visoes voltarem a rodar como o
-- dono. O ACL por coluna que existia antes continua intacto e volta com o GRANT abaixo: sem ele a consulta
-- que a main ja fazia perde a coluna.
REVOKE SELECT ON public.drivers, public.lalamove_orders FROM authenticated;
GRANT SELECT ON public.drivers, public.lalamove_orders TO authenticated;

-- A visao de avisos que a 014000 (a gemea desta) cria: sai na volta, senao fica lendo uma tabela que voltou
-- a ser fechada. Se a gemea nao existir no banco, o DROP nao muda nada.
DROP VIEW IF EXISTS public.alerts_sent_operator_view;

-- Devolve a mesma expressao da main (a 009000), sem o zero da operadora e sem o celular de 9 digitos que a
-- ida passou a pegar. As bordas `(?<![[:alnum:]-])`/`(?![[:alnum:]-])` deixam passar periodo de anos
-- ("2024-2025") e codigo com letra junto ("OS1234"), como a ida.
CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
RETURNS text LANGUAGE sql IMMUTABLE PARALLEL SAFE SET search_path = '' AS $$
  SELECT regexp_replace(
           p_texto,
           '(?<![[:alnum:]-])(?:(?:\+?55[\s.-]?)?\(?[1-9]\d\)?[\s.-]?)?(9\d{4}|[2-9]\d{3})[\s.-]?(\d{4})(?![[:alnum:]-])',
           '***RESTRITO***', 'g');
$$;
REVOKE ALL ON FUNCTION public.mascarar_telefones(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.mascarar_telefones(text) TO authenticated, service_role;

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

COMMIT;
