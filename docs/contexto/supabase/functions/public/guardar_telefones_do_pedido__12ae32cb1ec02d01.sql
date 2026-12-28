CREATE OR REPLACE FUNCTION public.guardar_telefones_do_pedido()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
BEGIN
  IF TG_TABLE_NAME = 'lalamove_orders' THEN
    PERFORM public.guardar_telefone_digitado(NEW.id, 'coleta', NULL, NEW.pickup_contact_name, NEW.pickup_contact_phone);
    PERFORM public.guardar_telefone_digitado(NEW.id, 'entrega', NULL, NEW.customer_name, NEW.customer_phone);
  ELSE
    PERFORM public.guardar_telefone_digitado(NEW.order_id, 'parada', NEW.stop_index, NEW.contact_name, NEW.contact_phone);
  END IF;
  RETURN NULL;
END;
$function$
