\set ON_ERROR_STOP on
\echo 'telefone/visoes de operador: nada de telefone ou conteudo bruto na mao de quem nao deve'

DO $$
DECLARE
  falhas text := '';
BEGIN
  -- A tela le pela visao: se o SELECT da tabela voltar, o telefone volta cru.
  IF has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT') THEN
    falhas := falhas || ' lalamove_stops com SELECT de tabela;';
  END IF;
  IF has_column_privilege('authenticated', 'public.lalamove_stops_operator_view', 'contact_phone', 'SELECT') IS FALSE THEN
    falhas := falhas || ' lalamove_stops_operator_view sem contact_phone;';
  END IF;
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    falhas := falhas || ' contact_phone legivel na tabela;';
  END IF;
  IF has_table_privilege('authenticated', 'public.lalamove_orders', 'SELECT') THEN
    falhas := falhas || ' lalamove_orders com SELECT de tabela;';
  END IF;
  IF has_table_privilege('authenticated', 'public.drivers', 'SELECT') THEN
    falhas := falhas || ' drivers com SELECT de tabela;';
  END IF;

  -- Conteudo bruto do evento e da troca de pedido: so o servidor.
  IF has_column_privilege('authenticated', 'public.order_geo_events', 'payload', 'SELECT') THEN
    falhas := falhas || ' payload do evento legivel;';
  END IF;
  IF has_column_privilege('authenticated', 'public.lalamove_order_replacements', 'raw_payload', 'SELECT') THEN
    falhas := falhas || ' raw_payload legivel;';
  END IF;

  -- Visoes: leem pelo dono da visao, senao o operador toma permission denied na tabela.
  IF EXISTS (SELECT 1 FROM pg_class c
              WHERE c.oid IN ('public.orders_safe_view'::regclass, 'public.orders_operator_view'::regclass)
                AND coalesce(array_to_string(c.reloptions, ','), '') NOT LIKE '%security_invoker=false%') THEN
    falhas := falhas || ' visao de pedido nao le pelo dono;';
  END IF;

  -- Evento de localizacao deixou de ser leitura de qualquer um logado: precisa de papel.
  IF NOT EXISTS (SELECT 1 FROM pg_policies
                  WHERE schemaname = 'public' AND tablename = 'order_geo_events' AND policyname = 'order_geo_events_read'
                    AND qual LIKE '%has_role%') THEN
    falhas := falhas || ' evento de localizacao sem papel;';
  END IF;
  IF EXISTS (SELECT 1 FROM pg_policies
              WHERE schemaname = 'public' AND tablename = 'alert_configurations'
                AND policyname = 'Viewers can view alert configs') THEN
    falhas := falhas || ' configuracao de alerta aberta a visitante;';
  END IF;

  IF falhas <> '' THEN
    RAISE EXCEPTION 'falhou:%', falhas;
  END IF;
  RAISE NOTICE 'OK: stops, pedidos, drivers, evento e troca de pedido sem dado cru para quem consulta';
END
$$;

-- A volta devolve o que a subida tirou. O `\ir` resolve pelo CWD do psql, nao pelo arquivo: quando o
-- run.sh manda o teste por stdin o CWD e a raiz do repositorio. Por isso o caminho e relativo a raiz.
\ir supabase/rollbacks/20270110023000_telefones_e_visoes_de_operador.sql

DO $$
BEGIN
  IF NOT has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT') THEN
    RAISE EXCEPTION 'a volta nao devolveu o SELECT da tabela lalamove_stops';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_class c WHERE c.oid = 'public.orders_safe_view'::regclass
                   AND coalesce(array_to_string(c.reloptions, ','), '') LIKE '%security_invoker=true%') THEN
    RAISE EXCEPTION 'a volta nao devolveu orders_safe_view a security_invoker = true';
  END IF;
  RAISE NOTICE 'OK: volta da 20270110023000 devolve o estado anterior';
END
$$;
