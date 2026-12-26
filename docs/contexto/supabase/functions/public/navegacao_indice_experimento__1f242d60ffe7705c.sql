CREATE OR REPLACE FUNCTION public.navegacao_indice_experimento(_user_id uuid, _chave text)
 RETURNS integer
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO 'public'
AS $function$
DECLARE
  entrada text := coalesce(_chave, '') || ':' || coalesce(_user_id::text, '');
  hash bigint := 2166136261;
  i integer;
BEGIN
  FOR i IN 1..char_length(entrada) LOOP
    hash := (hash # ascii(substr(entrada, i, 1))) & 4294967295;
    hash := (hash * 16777619) & 4294967295;
  END LOOP;
  RETURN (hash % 2)::integer;
END;
$function$
