-- 796 (auditoria orfaos-e-pendencias-2026-12-14): operador e visualizador
-- liam `lalamove_orders.customer_phone`/`driver_phone`/`pickup_contact_phone` e
-- `drivers.phone` inteiros pela tabela. As colunas existiam no grant de
-- `authenticated` (71 e 36 colunas) e nenhuma policy restringia por coluna, entao
-- o telefone do cliente e do motorista vazava para quem so precisa despachar.
--
-- As views de mascara ja existiam (orders_operator_view, orders_safe_view,
-- drivers_safe_view) e mascaravam via `has_role` - mas ninguem as consumia.
-- Aqui a tabela continua legivel (o app le `*` e colunas de dashboard), e o
-- telefone passa a ser negado; quem precisa do telefone real le a view, que
-- devolve o numero para admin/manager e `***RESTRITO***` para os demais.

-- 1) orders_operator_view completa 3 colunas de telefone que a view nao expunha.
CREATE OR REPLACE VIEW public.orders_operator_view AS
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
   FROM public.lalamove_orders;

COMMENT ON VIEW public.orders_operator_view IS
  'Pedidos para operador/visualizador: telefones mascarados, numero real so para admin/manager (item 796).';

-- 2) A tabela deixa de entregar os telefones crus para `authenticated`.
--    `service_role` (edges, jobs) manteve o grant completo e segue sem mudanca.
REVOKE SELECT (customer_phone, driver_phone, pickup_contact_phone)
  ON public.lalamove_orders FROM authenticated;
REVOKE SELECT (customer_phone, driver_phone, pickup_contact_phone)
  ON public.lalamove_orders FROM anon;
REVOKE SELECT (phone) ON public.drivers FROM authenticated;
REVOKE SELECT (phone) ON public.drivers FROM anon;

-- 3) A view de motorista era gravavel para `authenticated` (INSERT, UPDATE,
--    DELETE, TRUNCATE herdados do grant padrao). Ela nao tem INSTEAD OF trigger,
--    entao toda escrita falhava em tempo de execucao; vira somente leitura.
REVOKE ALL ON public.drivers_safe_view FROM authenticated;
GRANT SELECT ON public.drivers_safe_view TO authenticated;
REVOKE ALL ON public.orders_safe_view FROM anon;
REVOKE ALL ON public.orders_operator_view FROM anon;
GRANT SELECT ON public.orders_safe_view TO authenticated;
GRANT SELECT ON public.orders_operator_view TO authenticated;