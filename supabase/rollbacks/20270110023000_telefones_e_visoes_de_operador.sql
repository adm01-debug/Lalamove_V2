-- Reversao de 20270110023000_telefones_e_visoes_de_operador.sql
-- Volta ao estado de producao registrado na migration: lalamove_stops com SELECT das colunas abertas
-- para authenticated (`contact_phone` continua SEM leitura, como a 20270110017000 deixou) e
-- orders_safe_view com security_invoker = false, como esta no ar. As visoes de operador nao sao
-- tocadas aqui: quem as recria e desfaz e a 20270110025000.
-- Aplicar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>

BEGIN;

-- GRANT SELECT de tabela reabriria `contact_phone` (anula o REVOKE por coluna). Reabre-se coluna a
-- coluna, como a 20261230122000 faz: o numero so sai pela visao com mascara por papel.
REVOKE SELECT ON public.lalamove_stops FROM anon, authenticated;
DO $$
DECLARE
  cols text;
BEGIN
  SELECT string_agg(quote_ident(a.attname), ', ' ORDER BY a.attnum)
    INTO cols
    FROM pg_attribute a
   WHERE a.attrelid = 'public.lalamove_stops'::regclass
     AND a.attnum > 0 AND NOT a.attisdropped
     AND a.attname <> 'contact_phone';
  IF cols IS NULL THEN
    RAISE EXCEPTION 'lalamove_stops sem colunas para reabrir';
  END IF;
  EXECUTE 'GRANT SELECT (' || cols || ') ON public.lalamove_stops TO authenticated';
  IF has_column_privilege('authenticated', 'public.lalamove_stops', 'contact_phone', 'SELECT')
     OR has_column_privilege('anon', 'public.lalamove_stops', 'contact_phone', 'SELECT') THEN
    RAISE EXCEPTION 'lalamove_stops.contact_phone ficou legivel depois do desfazer';
  END IF;
END
$$;

-- Configuracao de alerta volta ao estado anterior: a tabela inteira legivel por quem consulta (era o
-- buraco que a 20270110023000 fechou, e a leitura passa de novo por esta tabela, nao pela visao).
GRANT SELECT ON public.alert_configurations TO authenticated;
REVOKE SELECT ON public.alert_configurations_operator_view FROM authenticated;

ALTER VIEW public.orders_safe_view SET (security_invoker = false);

DO $$
BEGIN
  IF to_regclass('public.lalamove_stops_operator_view') IS NOT NULL THEN
    EXECUTE $c$COMMENT ON VIEW public.lalamove_stops_operator_view IS
      'Paradas do pedido para as telas; telefone inteiro so para administrador e gerente.'$c$;
  END IF;
END
$$;

COMMENT ON VIEW public.orders_safe_view IS NULL;

-- A 20270110025000 recria as duas visoes de operador e e ela que as desfaz na ordem certa
-- (DROP + CREATE, com os acessos de volta). Aqui nao se toca nelas: mexer aqui deixaria
-- sobra para a volta da 025000.

COMMIT;
