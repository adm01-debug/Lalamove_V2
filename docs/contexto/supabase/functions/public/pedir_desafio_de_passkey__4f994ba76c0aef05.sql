CREATE OR REPLACE FUNCTION public.pedir_desafio_de_passkey(p_ip inet, p_challenge text, p_limite integer DEFAULT 10, p_janela_segundos integer DEFAULT 300, p_tipo text DEFAULT 'authentication'::text, p_user_id uuid DEFAULT NULL::uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  ja_existem integer;
  novo_id uuid;
BEGIN
  IF p_challenge IS NULL OR length(p_challenge) < 16 THEN
    RAISE EXCEPTION 'challenge invalido' USING ERRCODE = '22023';
  END IF;

  IF p_tipo NOT IN ('authentication', 'registration') THEN
    RAISE EXCEPTION 'tipo de desafio invalido' USING ERRCODE = '22023';
  END IF;

  IF p_tipo = 'registration' AND p_user_id IS NULL THEN
    RAISE EXCEPTION 'desafio de cadastro sem usuario' USING ERRCODE = '22023';
  END IF;

  IF p_ip IS NOT NULL THEN
    SELECT count(*) INTO ja_existem
      FROM public.webauthn_challenges
     WHERE created_by_ip = p_ip
       AND created_at > now() - make_interval(secs => greatest(p_janela_segundos, 1));

    IF ja_existem >= greatest(p_limite, 1) THEN
      RETURN NULL;
    END IF;
  END IF;

  INSERT INTO public.webauthn_challenges (user_id, challenge, type, expires_at, created_by_ip)
  VALUES (p_user_id, p_challenge, p_tipo, now() + interval '5 minutes', p_ip)
  RETURNING id INTO novo_id;

  RETURN novo_id;
END;
$function$
