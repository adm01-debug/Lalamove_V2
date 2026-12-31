-- Chave da exigencia de segundo fator nas regras de leitura.
--
-- A 20270110009500 (telefone) e a 20270110008500 (cadastros externos) decidem
-- por `public.current_aal2()`: sem segundo fator, nao leem. Em 31/12/2026 a
-- producao tinha 8 contas e NENHUMA com segundo fator verificado, entao as duas
-- trancariam todas as pessoas no primeiro dia.
--
-- Esta migration cria a chave que decide se o segundo fator e exigido. Nasce
-- DESLIGADA (is_enabled = false) e continua desligada ate todo mundo ter
-- cadastrado o fator pela tela `/mfa-enroll`, que ja existe e ja e aberta a
-- qualquer pessoa logada (route-config.ts: `/mfa-enroll` com requireMFA: false).
-- Ligar e depois um clique no painel de flags, sem migration.
--
-- Nome da chave: segundo-fator-obrigatorio. Leitura: public.segundo_fator_exigido().
-- Volta: supabase/rollbacks/, mesmo nome.
BEGIN;

INSERT INTO public.feature_flags (name, description, is_enabled, rules)
VALUES (
  'segundo-fator-obrigatorio',
  'Exige segundo fator (TOTP) para ler telefone e cadastros externos. Desligada ate todas as contas com papel cadastrarem o fator em /mfa-enroll.',
  false,
  '{}'::jsonb
)
ON CONFLICT (name) DO NOTHING;

CREATE OR REPLACE FUNCTION public.segundo_fator_exigido()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT coalesce(
    (SELECT is_enabled FROM public.feature_flags WHERE name = 'segundo-fator-obrigatorio'),
    false
  );
$$;

-- O PostgreSQL nao aceita "COMMENT ... IS" com literal nesta forma; ele le o
-- corpo como comando (o ensaio no banco descartavel provou). Comentario fica no
-- cabecalho do arquivo e em COMMENT ON TABLE, que aceita literal.

REVOKE ALL ON FUNCTION public.segundo_fator_exigido() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.segundo_fator_exigido() TO authenticated, service_role;

-- Confere na mesma transacao: a chave tem de existir, desligada, e a funcao
-- tem de responder false para quem le pela chave.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.feature_flags WHERE name = 'segundo-fator-obrigatorio') THEN
    RAISE EXCEPTION 'chave segundo-fator-obrigatorio nao foi criada';
  END IF;
  IF public.segundo_fator_exigido() IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'chave second-factor nasceu ligada; tem de nascer desligada';
  END IF;
END
$$;

COMMIT;
