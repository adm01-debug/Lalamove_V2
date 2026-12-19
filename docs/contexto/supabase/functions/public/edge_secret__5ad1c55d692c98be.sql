CREATE OR REPLACE FUNCTION public.edge_secret(p_name text)
 RETURNS text
 LANGUAGE sql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  SELECT s.value FROM public.edge_secrets s WHERE s.name = p_name;
$function$
