CREATE OR REPLACE FUNCTION public.guardar_telefone_digitado(p_order_id uuid, p_papel text, p_stop_index integer, p_nome text, p_telefone text)
 RETURNS void
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
  INSERT INTO public.pedido_telefones_digitados (order_id, papel, stop_index, nome, telefone, informado_por)
  SELECT p_order_id, p_papel, p_stop_index, nullif(btrim(p_nome), ''), btrim(p_telefone), auth.uid()
   WHERE nullif(btrim(p_telefone), '') IS NOT NULL
     AND position('*' IN p_telefone) = 0
     AND btrim(p_telefone) IS DISTINCT FROM (
       SELECT t.telefone FROM public.pedido_telefones_digitados t
        WHERE t.order_id = p_order_id AND t.papel = p_papel
          AND t.stop_index IS NOT DISTINCT FROM p_stop_index
        ORDER BY t.id DESC LIMIT 1);
$function$
