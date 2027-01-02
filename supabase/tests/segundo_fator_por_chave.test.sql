-- Chave do segundo fator (20261231000600): a prova por papel, medida no banco.
--
-- Para cada papel, duas perguntas:
--   1. a chave responde?  (sim: leitura das regras que dependem dela nunca morre por falta de permissao)
--   2. ela responde DESLIGADA antes de alguem ligar?  (sim: ninguem fica trancado no primeiro dia)
--
-- A conta de visitante (anon) NAO pode executar: a chave nao e assunto de quem nao entrou.
-- Roda no banco de ensaio, depois das migrations.
\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------
-- 1. Nasce desligada
-- ---------------------------------------------------------------------------
DO $$
BEGIN
  IF public.segundo_fator_exigido() IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'a chave nasceu ligada: quem tem papel perde a leitura no primeiro dia';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 2. Cada papel le a chave e ve o mesmo estado da linha
-- ---------------------------------------------------------------------------
DO $$
DECLARE
  papel text;
  resposta boolean;
  esperado boolean;
BEGIN
  SELECT is_enabled INTO esperado FROM public.feature_flags WHERE name = 'segundo-fator-obrigatorio';

  FOREACH papel IN ARRAY ARRAY['authenticated', 'service_role'] LOOP
    EXECUTE format('SET LOCAL ROLE %I', papel);
    SELECT public.segundo_fator_exigido() INTO resposta;
    RESET ROLE;
    IF resposta IS DISTINCT FROM esperado THEN
      RAISE EXCEPTION 'papel % leu % mas a linha diz %', papel, resposta, esperado;
    END IF;
  END LOOP;

  IF has_function_privilege('anon', 'public.segundo_fator_exigido()', 'EXECUTE') THEN
    RAISE EXCEPTION 'visitante executa a chave';
  END IF;
END $$;

-- ---------------------------------------------------------------------------
-- 3. Ligada pela linha, a chave responde ligada para quem tem papel
--    (a escrita na tabela e do dono do banco; o papel `authenticated` nao grava
--     flag, e a policy de admin da tabela nao e o assunto deste teste)
-- ---------------------------------------------------------------------------
UPDATE public.feature_flags SET is_enabled = true WHERE name = 'segundo-fator-obrigatorio';
DO $$
BEGIN
  IF public.segundo_fator_exigido() IS DISTINCT FROM true THEN
    RAISE EXCEPTION 'chave ligada na linha e resposta desligada';
  END IF;
END $$;

UPDATE public.feature_flags SET is_enabled = false WHERE name = 'segundo-fator-obrigatorio';

DO $$
BEGIN
  IF public.segundo_fator_exigido() IS DISTINCT FROM false THEN
    RAISE EXCEPTION 'chave desligada na linha e resposta ligada';
  END IF;
END $$;
