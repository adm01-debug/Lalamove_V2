-- 796 (auditoria orfaos-e-pendencias-2026-12-14): operador e visualizador liam
-- `lalamove_orders.customer_phone`/`driver_phone`/`pickup_contact_phone` e
-- `drivers.phone` inteiros pela tabela. As colunas estavam no grant de
-- `authenticated` (71 e 36 colunas) e nenhuma policy restringe por coluna, entao o
-- telefone do cliente e do motorista vazava para quem so precisa despachar.
--
-- As views de mascara existiam, mas ninguem as consumia; e elas sao
-- `security_invoker=true`, entao mascaram so o ROTULO: o telefone cru continua
-- legivel pela tabela. Fechar a coluna sem trocar o modo da view quebra tudo, porque
-- a view herda o grant de coluna de quem consulta e passa a dar "permission denied"
-- ate para admin. Por isso as tres views ficam `security_definer` (rodam como o dono,
-- `postgres`, que tem o grant completo) e mascaram na EXPRESSAO, com `auth.uid()`
-- resolvido do JWT de quem consulta. Para nao virar porta lateral, cada view passa a
-- checar que o usuario tem algum papel - que e exatamente a visibilidade que a
-- policy de `lalamove_orders`/`drivers` ja dava hoje.

-- 1) orders_operator_view: 3 colunas de telefone mascaradas + guarda de papel.
--    `DROP` antes do `CREATE`: `CREATE OR REPLACE VIEW` exige manter nome e ordem de
--    toda coluna ja existente, e as colunas de telefone entram no fim. Os grants sao
--    recolocados no fim da migration.
DROP VIEW IF EXISTS public.orders_operator_view;
CREATE VIEW public.orders_operator_view WITH (security_invoker = false) AS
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
   FROM public.lalamove_orders
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role)
     OR has_role(auth.uid(), 'viewer'::app_role);

COMMENT ON VIEW public.orders_operator_view IS
  'Pedidos para operador/visualizador com telefones mascarados; numero real so para admin/manager (item 796).';

-- 2) drivers_safe_view: telefone mascarado + a mesma guarda de papel.
DROP VIEW IF EXISTS public.drivers_safe_view;
CREATE VIEW public.drivers_safe_view WITH (security_invoker = false) AS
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
   FROM public.drivers
  WHERE has_role(auth.uid(), 'admin'::app_role)
     OR has_role(auth.uid(), 'manager'::app_role)
     OR has_role(auth.uid(), 'operator'::app_role)
     OR has_role(auth.uid(), 'viewer'::app_role);

COMMENT ON VIEW public.drivers_safe_view IS
  'Motoristas para operador/visualizador com telefone mascarado; numero real so para admin/manager (item 796).';

-- 3) A tabela deixa de entregar os telefones crus para `authenticated`.
--    `REVOKE SELECT (coluna)` NAO resolve: o grant de tabela cobre todas as colunas e
--    o Postgres continua autorizando por ele. O caminho e derrubar o `SELECT` da
--    tabela e reconceder coluna a coluna, sem os telefones. A lista sai do catalogo,
--    entao uma coluna nova ja entra liberada e nada fica invisivel para o app.
--    `service_role` (edges, jobs) mantem o grant completo e segue sem mudanca.
REVOKE SELECT ON public.lalamove_orders FROM authenticated;
REVOKE SELECT ON public.lalamove_orders FROM anon;
REVOKE SELECT ON public.drivers FROM authenticated;
REVOKE SELECT ON public.drivers FROM anon;

DO $$
DECLARE
  alvo record;
  cols text;
BEGIN
  FOR alvo IN
    SELECT * FROM (VALUES
      ('lalamove_orders', ARRAY['customer_phone', 'driver_phone', 'pickup_contact_phone']),
      ('drivers',         ARRAY['phone'])
    ) AS t(tabela, proibidas)
  LOOP
    SELECT string_agg(quote_ident(attname), ', ' ORDER BY attnum)
      INTO cols
      FROM pg_attribute
     WHERE attrelid = format('public.%I', alvo.tabela)::regclass
       AND attnum > 0
       AND NOT attisdropped
       AND NOT (attname = ANY (alvo.proibidas));

    IF cols IS NULL THEN
      RAISE EXCEPTION 'sem colunas liberaveis em %', alvo.tabela;
    END IF;

    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, alvo.tabela);
  END LOOP;
END
$$;

-- 4) `drivers_safe_view` estava gravavel para `authenticated` (INSERT, UPDATE,
--    DELETE, TRUNCATE herdados do grant padrao), o que numa view sem INSTEAD OF
--    trigger so gerava erro em tempo de execucao. Vira somente leitura.
REVOKE ALL ON public.drivers_safe_view FROM authenticated;
REVOKE ALL ON public.drivers_safe_view FROM anon;
GRANT SELECT ON public.drivers_safe_view TO authenticated;
GRANT SELECT ON public.orders_safe_view TO authenticated;
GRANT SELECT ON public.orders_operator_view TO authenticated;