-- Volta da 20270110007000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Antes de rodar: nenhuma tela publicada pode estar lendo estas visoes.
--
-- A 20270110007000 REVOGA SELECT nas colunas de telefone de `lalamove_orders` e `drivers`
-- e mascara na EXPRESSAO das views. Derrubar apenas as views deixaria as telas sem
-- telefone nenhum, porque o grant de coluna continua revogado. Por isso este rollback
-- devolve o grant de todas as colunas ANTES de derrubar as views.

GRANT SELECT ON public.lalamove_orders TO authenticated;
GRANT SELECT ON public.drivers TO authenticated;

DROP VIEW IF EXISTS public.orders_operator_view;
DROP VIEW IF EXISTS public.drivers_safe_view;

GRANT SELECT ON public.orders_safe_view TO authenticated;