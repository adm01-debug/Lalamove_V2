-- Reversao de 20261230125000_orders_operator_view_le_pela_visao.sql
-- Volta `orders_operator_view` ao estado de producao: `security_invoker = true`.

ALTER VIEW public.orders_operator_view SET (security_invoker = true);
