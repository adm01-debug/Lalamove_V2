CREATE OR REPLACE FUNCTION public.limpar_desafios_de_passkey_vencidos()
 RETURNS integer
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  apagados integer;
BEGIN
  DELETE FROM public.webauthn_challenges
   WHERE expires_at < now() - interval '1 hour';
  GET DIAGNOSTICS apagados = ROW_COUNT;
  RETURN apagados;
END;
$function$
