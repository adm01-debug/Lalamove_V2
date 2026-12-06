CREATE OR REPLACE FUNCTION public.log_mfa_session()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_user_id UUID := auth.uid();
BEGIN
  -- Sem usuario autenticado nao ha sessao a auditar. Antes, user_id ia NULL e
  -- o INSERT morreria em 23502: melhor nao gravar do que gravar linha orfa.
  IF v_user_id IS NULL THEN
    RAISE WARNING 'log_mfa_session: chamada sem usuario autenticado, nada gravado';
    RETURN COALESCE(NEW, NULL);
  END IF;

  INSERT INTO public.mfa_sessions (
    user_id,
    factor_id,
    aal_level,
    verified,
    verified_at,
    expires_at,
    ip_address,
    user_agent
  )
  VALUES (
    v_user_id,
    NULL,
    COALESCE(auth.jwt() ->> 'aal', 'aal1'),
    TRUE,
    now(),
    now() + interval '1 hour',
    NULL,
    NULL
  );

  RETURN COALESCE(NEW, NULL);
END;
$function$
