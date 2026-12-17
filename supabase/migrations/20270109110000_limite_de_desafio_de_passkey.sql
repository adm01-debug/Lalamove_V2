-- Item 770 (B-EDGE-21): `passkey-login` gera o desafio de autenticacao antes de
-- saber quem esta chamando (o WebAuthn exige o desafio antes da assinatura).
-- Cada chamada grava uma linha em `webauthn_challenges`, sem limite nenhum:
-- com o endpoint publico, qualquer um infla a tabela e o custo de banco.
--
-- O limite e por IP em janela deslizante. A tabela nao tem coluna de IP e o
-- desafio precisa sobreviver ao round-trip do navegador (continua indo para o
-- cliente); o registro ganha `created_by_ip` apenas para contar. Coluna nova e
-- nullable: linha antiga ou criada por outro caminho nao entra na conta.
--
-- Reverter:
--   DROP FUNCTION IF EXISTS public.pedir_desafio_de_passkey(inet, integer, integer);
--   DROP FUNCTION IF EXISTS public.limpar_desafios_de_passkey_vencidos();
--   ALTER TABLE public.webauthn_challenges DROP COLUMN IF EXISTS created_by_ip;

ALTER TABLE public.webauthn_challenges
  ADD COLUMN IF NOT EXISTS created_by_ip inet;

COMMENT ON COLUMN public.webauthn_challenges.created_by_ip IS
  'Item 770: IP que pediu o desafio, usado para limitar a geracao. NULL em linha anterior a migration.';

CREATE INDEX IF NOT EXISTS idx_webauthn_challenges_por_ip
  ON public.webauthn_challenges (created_by_ip, created_at DESC);

-- Pedido de desafio com limite: conta os desafios do mesmo IP na janela e so
-- grava quando ainda ha folga. Devolve NULL quando o limite estourou (a edge
-- responde 429) e devolve o id quando gravou. SECURITY DEFINER porque a edge
-- roda com service_role, mas a checagem de janela precisa ver a tabela inteira.
CREATE OR REPLACE FUNCTION public.pedir_desafio_de_passkey(
  p_ip inet,
  p_challenge text,
  p_limite integer DEFAULT 10,
  p_janela_segundos integer DEFAULT 300
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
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
$fn$;

COMMENT ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer) IS
  'Item 770: grava o desafio de passkey respeitando o limite por IP na janela. NULL = limite estourado.';

-- Os desafios sao de uso unico e expiram em 5 minutos; nada apagava os vencidos,
-- e a tabela so crescia. Esta funcao e chamada pela mesma rotina de limpeza dos
-- outros caches (job-worker) e e idempotente.
CREATE OR REPLACE FUNCTION public.limpar_desafios_de_passkey_vencidos()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  apagados integer;
BEGIN
  DELETE FROM public.webauthn_challenges
   WHERE expires_at < now() - interval '1 hour';
  GET DIAGNOSTICS apagados = ROW_COUNT;
  RETURN apagados;
END;
$fn$;

-- So as edges (service_role) chamam as duas: o navegador nunca fala com elas.
REVOKE ALL ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer) FROM anon, authenticated;
REVOKE ALL ON FUNCTION public.limpar_desafios_de_passkey_vencidos() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.limpar_desafios_de_passkey_vencidos() FROM anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pedir_desafio_de_passkey(inet, text, integer, integer) TO service_role;
GRANT EXECUTE ON FUNCTION public.limpar_desafios_de_passkey_vencidos() TO service_role;

-- Guarda: nenhuma das duas pode ter sobrado aberta para usuario logado.
DO $$
DECLARE sobra text;
BEGIN
  SELECT p.proname INTO sobra
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
   WHERE n.nspname = 'public'
     AND p.proname IN ('pedir_desafio_de_passkey', 'limpar_desafios_de_passkey_vencidos')
     AND (has_function_privilege('anon', p.oid, 'EXECUTE')
       OR has_function_privilege('authenticated', p.oid, 'EXECUTE'))
   LIMIT 1;
  IF sobra IS NOT NULL THEN
    RAISE EXCEPTION 'funcao de passkey ainda executavel por usuario: %', sobra;
  END IF;
END $$;
