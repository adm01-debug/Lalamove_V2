-- Reversao de 20261230122000_stops_sem_select_de_tabela.sql
-- Volta exatamente ao estado de producao registrado na migration: lalamove_stops com SELECT
-- de tabela para authenticated e orders_safe_view com security_invoker = true.

GRANT SELECT ON public.lalamove_stops TO authenticated;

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