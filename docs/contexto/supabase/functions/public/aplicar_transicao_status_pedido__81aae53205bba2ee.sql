CREATE OR REPLACE FUNCTION public.aplicar_transicao_status_pedido(p_order_id uuid, p_status_esperado text, p_novo_status text, p_lalamove_status text, p_change_reason text, p_metadata jsonb)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  UPDATE public.lalamove_orders
     SET status          = p_novo_status::public.order_status,
         updated_at      = now(),
         lalamove_status = COALESCE(NULLIF(p_lalamove_status, ''), lalamove_status),
         actual_delivery = CASE WHEN p_novo_status = 'COMPLETED' THEN now() ELSE actual_delivery END
   WHERE id = p_order_id
     AND (p_status_esperado IS NULL OR status::text = p_status_esperado);

  IF NOT FOUND THEN
    RETURN false;
  END IF;

  INSERT INTO public.lalamove_status_history (order_id, status, old_status, change_reason, metadata)
  VALUES (p_order_id, p_novo_status, p_status_esperado, p_change_reason, COALESCE(p_metadata, '{}'::jsonb));

  RETURN true;
END;
$function$
