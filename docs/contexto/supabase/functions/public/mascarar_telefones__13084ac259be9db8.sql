CREATE OR REPLACE FUNCTION public.mascarar_telefones(p_texto text)
 RETURNS text
 LANGUAGE sql
 IMMUTABLE PARALLEL SAFE
 SET search_path TO ''
AS $function$
  SELECT regexp_replace(
           regexp_replace(
             regexp_replace(
               p_texto,
               '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
               '***RESTRITO***', 'g'),
             '(?<!\d)9?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
             '***RESTRITO***', 'g'),
           '(?<!\d)(\+?55[\s.-]?)?\(?\d{2}\)?[\s.-]?\d{4}[\s.-]?\d{4}(?!\d)',
           '***RESTRITO***', 'g');
$function$
