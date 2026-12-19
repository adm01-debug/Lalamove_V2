CREATE OR REPLACE FUNCTION public.alertas_email_sem_chave()
 RETURNS TABLE(chave text, configurada boolean)
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT s.name AS chave, length(btrim(coalesce(s.value, ''))) > 0 AS configurada
  FROM public.edge_secrets s
  WHERE s.name = 'RESEND_API_KEY';
$function$
