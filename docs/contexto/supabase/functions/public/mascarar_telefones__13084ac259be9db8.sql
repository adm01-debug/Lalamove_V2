CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO ''
AS $function$
  SELECT regexp_replace(
           p_texto,
           '(?<![[:alnum:]-])(?:(?:\+?55[\s.-]{0,3})?\(?(?:0(?:\d{2})?)?[1-9]\d\)?[\s.-]{0,3})?(9[\s.-]?\d{4}|[2-9]\d{3})[\s.-]{0,3}(\d{4})(?![[:alnum:]-])',
           '***RESTRITO***', 'g');
$function$
