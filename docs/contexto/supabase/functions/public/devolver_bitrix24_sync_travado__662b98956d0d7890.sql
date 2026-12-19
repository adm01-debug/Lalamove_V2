CREATE OR REPLACE FUNCTION public.devolver_bitrix24_sync_travado(p_idade_minutos integer DEFAULT 10)
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_devolvidas integer;
BEGIN
  UPDATE public.bitrix24_sync
     SET sync_status = 'pending',
         last_error  = COALESCE(last_error, 'reserva expirada: devolvido para a fila')
   WHERE sync_status = 'processing'
     AND last_synced_at < now() - make_interval(mins => p_idade_minutos);

  GET DIAGNOSTICS v_devolvidas = ROW_COUNT;
  RETURN v_devolvidas;
END;
$function$
