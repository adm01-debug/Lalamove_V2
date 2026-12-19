CREATE OR REPLACE FUNCTION public.limpar_web_vitals_antigas()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  removidas integer;
BEGIN
  DELETE FROM public.web_vitals WHERE created_at < now() - interval '90 days';
  GET DIAGNOSTICS removidas = ROW_COUNT;
  RETURN removidas;
END;
$function$
