-- Reversao de 20270110023000_telefones_e_visoes_de_operador.sql
-- Volta ao estado de producao registrado na migration: lalamove_stops com SELECT de tabela para
-- authenticated, orders_safe_view e orders_operator_view com security_invoker = true.
-- Aplicar com: psql -v ON_ERROR_STOP=1 --single-transaction -f <este arquivo>

BEGIN;

GRANT SELECT ON public.lalamove_stops TO authenticated;

-- Configuracao de alerta volta ao estado anterior: a tabela inteira legivel por quem consulta (era o
-- buraco que a 20270110023000 fechou, e a leitura passa de novo por esta tabela, nao pela visao).
GRANT SELECT ON public.alert_configurations TO authenticated;
REVOKE SELECT ON public.alert_configurations_operator_view FROM authenticated;

ALTER VIEW public.orders_safe_view SET (security_invoker = true);

DO $$
BEGIN
  IF to_regclass('public.lalamove_stops_operator_view') IS NOT NULL THEN
    EXECUTE $c$COMMENT ON VIEW public.lalamove_stops_operator_view IS
      'Paradas do pedido para as telas; telefone inteiro so para administrador e gerente.'$c$;
  END IF;
END
$$;

COMMENT ON VIEW public.orders_safe_view IS NULL;

ALTER VIEW public.orders_operator_view SET (security_invoker = true);

COMMIT;
