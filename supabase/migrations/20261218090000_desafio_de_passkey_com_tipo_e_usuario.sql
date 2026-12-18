-- A-FE-26: o cadastro de passkey gravava o desafio no navegador, criava a
-- credencial e apagava o desafio sem conferir nada. O login ja e verificado na
-- edge `passkey-login`; falta o cadastro ser verificado igual, numa edge
-- `passkey-register` que confere clientDataJSON, origin, rpIdHash e a chave
-- publica antes de gravar em `user_passkeys`.
--
-- A edge precisa de um desafio de cadastro amarrado ao usuario logado, e a RPC
-- existente gravava sempre type='authentication' com user_id NULL. Ganha os
-- dois parametros opcionais; sem eles o comportamento do login nao muda.
CREATE OR REPLACE FUNCTION public.pedir_desafio_de_passkey(
  p_ip inet,
  p_challenge text,
  p_limite integer DEFAULT 10,
  p_janela_segundos integer DEFAULT 300,
  p_tipo text DEFAULT 'authentication',
  p_user_id uuid DEFAULT NULL
)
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

  -- Cadastro sempre pertence a alguem; login e descoberto pelo credentialId.
  IF p_tipo = 'registration' AND p_user_id IS NULL THEN
    RAISE EXCEPTION 'desafio de cadastro sem usuario' USING ERRCODE = '22023';
  END IF;

  -- Sem IP nao ha como limitar por origem; grava mesmo assim para nao
  -- bloquear login legitimo de proxy que nao repassa o cabecalho.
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
$function$;

-- Sobrecarga antiga (4 argumentos) continuaria sendo escolhida pelas chamadas
-- do login e gravaria type='authentication' sem passar pelos novos defaults.
DROP FUNCTION IF EXISTS public.pedir_desafio_de_passkey(inet, text, integer, integer);

REVOKE ALL ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer, text, uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer, text, uuid) TO service_role;

-- O default privilege do schema `public` (por `postgres`, tipo `f`) entrega
-- EXECUTE a anon/authenticated/service_role em toda funcao nova. O primeiro
-- create desta migration aplicou ANTES do REVOKE entrar em vigor, entao o
-- REVOKE acima e o que fecha a porta; o DO so acusa se ela continuar aberta.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
      FROM pg_proc p, aclexplode(coalesce(p.proacl, acldefault('f', p.proowner))) g
     WHERE p.oid = 'public.pedir_desafio_de_passkey(inet, text, integer, integer, text, uuid)'::regprocedure
       AND g.grantee IN ('anon'::regrole, 'authenticated'::regrole, 0::oid)
       AND g.privilege_type = 'EXECUTE'
  ) THEN
    RAISE EXCEPTION 'anon/authenticated ainda pode emitir desafio de passkey';
  END IF;
END;
$$;