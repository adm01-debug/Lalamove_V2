-- 796 (auditoria orfaos-e-pendencias-2026-12-14): operador e visualizador liam
-- `lalamove_orders.customer_phone`/`driver_phone`/`pickup_contact_phone` e
-- `drivers.phone` inteiros pela TABELA. As visoes `orders_operator_view`/`drivers_safe_view`
-- ja mascaravam na expressao desde 2026-03, mas ninguem era obrigado a passar por elas: o
-- grant de SELECT era de tabela, e grant de tabela cobre todas as colunas.
--
-- Medido na producao em 31/12 (projeto iecgydonctmabiijadsf):
--   has_table_privilege('authenticated','lalamove_orders','SELECT')                  = false
--   has_column_privilege('authenticated','lalamove_orders','customer_phone','SELECT') = false
-- Ou seja, o SELECT de tabela ja caiu e a view `security_invoker = true` passou a dar
-- 42501 para TODO papel (`20270110011000` so devolveu o SELECT das tres tabelas base que
-- ele lista). Por isso esta migration:
--   1) mantem as visoes `security_invoker = true` (o RLS da tabela continua valendo) e
--      acrescenta o WHERE de papel que a policy ja dava, para que uma visao sem linha
--      nao vire porta lateral se algum dia o RLS da tabela cair;
--   2) devolve `GRANT SELECT` de TABELA e derruba de novo com `REVOKE SELECT (coluna)`
--      nas tres colunas de telefone. `REVOKE` de coluna nao funciona enquanto existir
--      grant de tabela (ele cobre tudo), mas depois de derrubado, o grant de coluna so
--      volta para quem ja o tinha - logo o REVOKE e o que de fato fecha o buraco;
--   3) `drivers_safe_view` fica somente leitura.
--
-- `service_role` (edges e jobs) tem grant proprio e nao e tocado.

-- 1) As duas visoes de telefone: invoker + mascara na expressao + guarda de papel.
--    `DROP` antes do `CREATE` porque as colunas de telefone estao no fim e a ordem
--    precisa continuar a mesma (o app le pelo nome, mas o `CREATE OR REPLACE` nao
--    aceita reordenar). Os grants sao recolocados no fim.
DROP VIEW IF EXISTS public.orders_operator_view;
CREATE VIEW public.orders_operator_view WITH (security_invoker = true) AS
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

DROP VIEW IF EXISTS public.drivers_safe_view;
CREATE VIEW public.drivers_safe_view WITH (security_invoker = true) AS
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

-- 2) As visoes falam com as tabelas base como quem consulta: sem SELECT de tabela da
--    42501 para todo mundo (ver 20270110011000). Devolve o grant de tabela que estava
--    faltando para as duas visoes acima e mantem o mesmo estado do resto do schema.
GRANT SELECT ON TABLE public.lalamove_orders TO authenticated;
GRANT SELECT ON TABLE public.drivers TO authenticated;

-- 3) A tabela deixa de entregar os telefones crus, sem fechar o resto.
--
--    Armadilha do Postgres: `REVOKE SELECT (coluna)` NAO restringe enquanto existir
--    `GRANT SELECT` de TABELA - o grant de tabela cobre todas as colunas. E
--    `GRANT SELECT ON TABLE` reconcede tudo, inclusive o que foi revogado coluna a
--    coluna. Logo o estado desejado e: `SELECT` concedido COLUNA A COLUNA, em todas
--    menos as de telefone. Funciona igual ao grant de tabela para o app (leitura das
--    outras colunas, e a view invoker continua autorizada), e as tres colunas de
--    telefone so saem pela visao.
--
--    A lista de colunas sai do catalogo na hora: coluna criada depois desta migration
--    nao entra sozinha (o efeito e "nao le ate alguem decidir"), o que e o lado seguro
--    para dado pessoal.
DO $$
DECLARE
  alvo record;
  cols text;
  diag text;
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

    -- O `REVOKE` de tabela pode nao surtir efeito aqui: se o grant veio de
    -- `ALTER DEFAULT PRIVILEGES` do projeto Supabase, ele e global e o Postgres
    -- recusa mexer nele sem o `GRANT ... GRANTED BY ...` correspondente (erro que
    -- engole o `EXECUTE` dentro do bloco). Entao o revoga COLUNA A COLUNA tambem,
    -- que e o que realmente barra o telefone em qualquer caso, e falha alto se no
    -- fim a coluna continuar legivel pelo papel.
    BEGIN
    EXECUTE format('REVOKE SELECT ON TABLE public.%I FROM authenticated', alvo.tabela);
    SELECT relacl::text INTO diag FROM pg_class WHERE oid = format('public.%I', alvo.tabela)::regclass;
    RAISE NOTICE 'diag revoke tabela %: %', alvo.tabela, coalesce(diag, 'NULL');
    EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', alvo.tabela);
    SELECT relacl::text INTO diag FROM pg_class WHERE oid = format('public.%I', alvo.tabela)::regclass;
    RAISE NOTICE 'diag revoke all %: %', alvo.tabela, coalesce(diag, 'NULL');
    EXCEPTION WHEN OTHERS THEN
      RAISE NOTICE 'diag ERRO %: % (%)', alvo.tabela, SQLERRM, SQLSTATE;
    END;
    EXECUTE format('REVOKE SELECT (%s) ON public.%I FROM authenticated',
                   array_to_string(ARRAY(SELECT quote_ident(c) FROM unnest(alvo.proibidas) c), ', '),
                   alvo.tabela);
    EXECUTE format('GRANT SELECT (%s) ON public.%I TO authenticated', cols, alvo.tabela);

    IF array_length(alvo.proibidas, 1) > 1 AND EXISTS (
      SELECT 1 FROM unnest(alvo.proibidas) c
       WHERE has_column_privilege('authenticated', format('public.%I', alvo.tabela), c, 'SELECT')
    ) THEN
      RAISE EXCEPTION 'coluna de telefone continua legivel em % depois do REVOKE', alvo.tabela;
    END IF;
  END LOOP;
END
$$;

-- 4) `drivers_safe_view` estava gravavel para `authenticated` (INSERT, UPDATE, DELETE,
--    TRUNCATE herdados do grant padrao), o que numa view sem INSTEAD OF trigger so gerava
--    erro em tempo de execucao. Vira somente leitura.
REVOKE ALL ON public.drivers_safe_view FROM authenticated;
REVOKE ALL ON public.drivers_safe_view FROM anon;
GRANT SELECT ON public.drivers_safe_view TO authenticated;
GRANT SELECT ON public.orders_safe_view TO authenticated;
GRANT SELECT ON public.orders_operator_view TO authenticated;

-- 5) Conferencia final: o que precisa estar aberto continua aberto e o telefone nao.
DO $$
BEGIN
  IF NOT has_column_privilege('authenticated', 'public.lalamove_orders', 'status', 'SELECT')
     OR NOT has_column_privilege('authenticated', 'public.drivers', 'name', 'SELECT') THEN
    RAISE EXCEPTION 'a leitura das colunas sem telefone ficou fechada (a tela quebra)';
  END IF;
  IF has_column_privilege('authenticated', 'public.lalamove_orders', 'customer_phone', 'SELECT')
     OR has_column_privilege('authenticated', 'public.lalamove_orders', 'driver_phone', 'SELECT')
     OR has_column_privilege('authenticated', 'public.lalamove_orders', 'pickup_contact_phone', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_orders: telefone continua no grant de authenticated';
  END IF;
  IF has_column_privilege('authenticated', 'public.drivers', 'phone', 'SELECT') THEN
    RAISE EXCEPTION 'drivers: telefone continua no grant de authenticated';
  END IF;
  IF NOT has_table_privilege('service_role', 'public.lalamove_orders', 'SELECT') THEN
    RAISE EXCEPTION 'service_role perdeu o SELECT';
  END IF;
END
$$;
