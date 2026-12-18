-- Item 770: rate limit do desafio de passkey e limpeza dos vencidos.
--
-- Reconstrucao: em producao esta aplicada como a versao `20270110007000`
-- (carimbo futuro, gravado sem arquivo no repo). Este arquivo usa a data do dia
-- porque o carimbo define a ordem de aplicacao; o conteudo e o mesmo. Num banco
-- novo a versao sera esta; em producao a DDL e idempotente e nao reaplica nada.
--
-- Esta migration estava APLICADA em producao (`supabase_migrations.schema_migrations`)
-- sem arquivo no repositorio: o codigo de `passkey-login/limite.ts:33` chama
-- `pedir_desafio_de_passkey`, mas nada no repo a criava. Reconstruida a partir da
-- definicao real no banco (pg_get_functiondef), para que um banco novo suba igual.

CREATE TABLE IF NOT EXISTS public.webauthn_challenges (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid REFERENCES auth.users(id) ON DELETE CASCADE,
  challenge text NOT NULL,
  type text NOT NULL DEFAULT 'authentication',
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by_ip inet
);

CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_expires_at
  ON public.webauthn_challenges (expires_at);

-- Contagem por IP na janela: sem este indice o rate limit faz table scan.
CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_ip_created
  ON public.webauthn_challenges (created_by_ip, created_at);

ALTER TABLE public.webauthn_challenges ENABLE ROW LEVEL SECURITY;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.webauthn_challenges TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.webauthn_challenges TO service_role;

-- Pede o desafio contando os pedidos do mesmo IP na janela. Devolve o id gravado
-- e NULL quando o limite estourou (a edge traduz NULL em 429).
CREATE OR REPLACE FUNCTION public.pedir_desafio_de_passkey(
  p_ip inet,
  p_challenge text,
  p_limite integer DEFAULT 10,
  p_janela_segundos integer DEFAULT 300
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
  VALUES (NULL, p_challenge, 'authentication', now() + interval '5 minutes', p_ip)
  RETURNING id INTO novo_id;

  RETURN novo_id;
END;
$function$;

-- Apaga desafio vencido ha mais de uma hora (margem para releitura na verificacao).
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
$function$;

-- Chamada apenas por cron/service_role: sem grant para authenticated.
REVOKE ALL ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer) TO service_role;
REVOKE ALL ON FUNCTION public.limpar_desafios_de_passkey_vencidos() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.limpar_desafios_de_passkey_vencidos() TO service_role;

-- Job de limpeza diaria (jobid 70 em producao). Idempotente por nome.
SELECT cron.unschedule('limpar_desafios_de_passkey_vencidos')
 WHERE EXISTS (SELECT 1 FROM cron.job WHERE jobname = 'limpar_desafios_de_passkey_vencidos');

SELECT cron.schedule(
  'limpar_desafios_de_passkey_vencidos',
  '40 3 * * *',
  $$SELECT public.limpar_desafios_de_passkey_vencidos();$$
);

COMMENT ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer) IS
  'Item 770: rate limit por IP do desafio de passkey; NULL = limite estourado.';
COMMENT ON FUNCTION public.limpar_desafios_de_passkey_vencidos() IS
  'Item 770: apaga desafio de passkey vencido ha mais de 1 hora.';
