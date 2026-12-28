-- As duas visoes de operador foram criadas sem `security_invoker`, que e o padrao
-- do Postgres: elas rodam com o dono da view e NAO aplicam o RLS da tabela.
-- Medido em producao: `lalamove_stops` tem 5 policies e `notification_messages`
-- tem 2; com a view no padrao, um operador logado le a mensagem e o telefone de
-- pedido que nao e dele (provado em Postgres descartavel: 2 linhas em vez de 1).
-- Aqui as duas passam a respeitar quem consulta. Nenhuma coluna, nenhuma policy
-- e nenhum dado mudam. Rodar de novo da o mesmo resultado.
-- Volta: supabase/rollbacks/, mesmo nome.

DO $$
DECLARE
  alvo text;
BEGIN
  FOREACH alvo IN ARRAY ARRAY[
    'lalamove_stops_operator_view',
    'notification_messages_operator_view'
  ]
  LOOP
    IF to_regclass('public.' || alvo) IS NULL THEN
      RAISE EXCEPTION 'falta a visao %: aplique a 20270110009000 antes', alvo;
    END IF;

    EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', alvo);

    -- Confere na mesma transacao: qualquer sobra desfaz tudo.
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c
       WHERE c.oid = ('public.' || alvo)::regclass
         AND 'security_invoker=true' = ANY (c.reloptions)
    ) THEN
      RAISE EXCEPTION '%: a visao continua ignorando o RLS', alvo;
    END IF;
  END LOOP;
END
$$;