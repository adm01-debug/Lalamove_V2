CREATE OR REPLACE FUNCTION public.login_attempt_ip_from_headers()
 RETURNS inet
 LANGUAGE plpgsql
 STABLE
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_raw text;
  v_first text;
BEGIN
  v_raw := current_setting('request.headers', true);
  IF v_raw IS NULL THEN
    RETURN NULL;
  END IF;

  v_first := split_part(
    coalesce((v_raw::jsonb ->> 'x-forwarded-for'), ''),
    ',',
    1
  );
  v_first := btrim(v_first);

  IF v_first = '' THEN
    v_first := btrim(coalesce(v_raw::jsonb ->> 'cf-connecting-ip', ''));
  END IF;
  IF v_first = '' THEN
    v_first := btrim(coalesce(v_raw::jsonb ->> 'x-real-ip', ''));
  END IF;

  -- Entrada suja vira "IP desconhecido" em vez de erro: lockout por e-mail
  -- continua funcionando mesmo se o cabecalho vier estranho.
  BEGIN
    RETURN NULLIF(v_first, '')::inet;
  EXCEPTION WHEN others THEN
    RETURN NULL;
  END;
END;
$function$
