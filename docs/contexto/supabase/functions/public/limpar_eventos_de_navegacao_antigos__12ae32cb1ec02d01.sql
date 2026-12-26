CREATE OR REPLACE FUNCTION public.limpar_eventos_de_navegacao_antigos()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  removidos integer;
BEGIN
  DELETE FROM public.ui_navigation_events WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS removidos = ROW_COUNT;
  RETURN removidos;
END;
$function$
