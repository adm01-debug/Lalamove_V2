-- Volta da 20270110009500: para de guardar os telefones novos.
-- A tabela e o que ja foi guardado FICAM: telefone digitado nao se apaga.
DROP TRIGGER IF EXISTS guardar_telefones_do_pedido ON public.lalamove_orders;
DROP TRIGGER IF EXISTS guardar_telefones_do_pedido ON public.lalamove_stops;
DROP FUNCTION IF EXISTS public.guardar_telefones_do_pedido();
DROP FUNCTION IF EXISTS public.guardar_telefone_digitado(uuid, text, integer, text, text);
