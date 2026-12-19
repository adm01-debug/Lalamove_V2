CREATE OR REPLACE FUNCTION public.current_aal2()
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO 'pg_catalog', 'pg_temp'
AS $function$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$function$
