CREATE OR REPLACE FUNCTION public.current_aal2()
 RETURNS boolean
 LANGUAGE sql
 STABLE
AS $function$
  select coalesce((auth.jwt() ->> 'aal') = 'aal2', false);
$function$
