-- E212 (30/12): nada de teste encosta em pedido ou motorista de verdade.
--
-- O que estava errado: a integracao com a Lalamove tem uma parada de emergencia que vive na
-- tabela `feature_flags`, com o nome `integracao_lalamove_ativa`. O codigo le a flag desde a
-- etapa 191, mas a linha nunca foi criada: em producao a tabela tem so 4 flags e essa nao esta
-- entre elas. Sem linha, a leitura responde "integracao ligada" e a parada nao existe.
--
-- Esta migration cria a linha ligada, que e o estado de hoje (chamada real permitida), e
-- garante que quem opera consegue desliga-la sem deploy. Nao muda comportamento nenhum.
--
-- Desligar quando quiser provar algo sem motorista: UPDATE public.feature_flags
--   SET is_enabled = false WHERE name = 'integracao_lalamove_ativa';
-- A edge le a flag com cache de 30 s.

INSERT INTO public.feature_flags (name, description, is_enabled)
VALUES (
  'integracao_lalamove_ativa',
  'Parada de emergencia da Lalamove: desligada, nenhuma chamada sai para a Lalamove (cotacao, pedido, cancelamento). Criada pela E212.',
  true
)
ON CONFLICT (name) DO NOTHING;

-- A Zapp tem a mesma parada no codigo (FLAGS_INTEGRACAO.zapp). A linha tambem faltava.
INSERT INTO public.feature_flags (name, description, is_enabled)
VALUES (
  'integracao_zapp_ativa',
  'Parada de emergencia do Zapp: desligada, nenhuma chamada sai para o Zapp. Criada pela E212.',
  true
)
ON CONFLICT (name) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM public.feature_flags WHERE name = 'integracao_lalamove_ativa'
  ) THEN
    RAISE EXCEPTION 'A parada de emergencia da Lalamove nao foi criada';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM public.feature_flags WHERE name = 'integracao_zapp_ativa'
  ) THEN
    RAISE EXCEPTION 'A parada de emergencia do Zapp nao foi criada';
  END IF;
END $$;