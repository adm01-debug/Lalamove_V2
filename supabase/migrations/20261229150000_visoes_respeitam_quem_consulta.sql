-- As quatro visoes de operador foram criadas sem `security_invoker`, que e o padrao
-- do Postgres: elas rodam com o dono da view e NAO aplicam o RLS da tabela. Medido
-- em producao (`pg_class.reloptions`), todas terminaram em `security_invoker=false`:
--
--   drivers_safe_view                    security_invoker=false
--   lalamove_stops_operator_view         security_invoker=false
--   notification_messages_operator_view  security_invoker=false
--   orders_operator_view                 security_invoker=false
--   orders_safe_view                     security_invoker=true   <- correta
--
-- Em Postgres descartavel, operador logado no pedido A lia 2 linhas por uma view
-- dessas em vez de 1, incluindo o telefone de outro pedido. Aqui as quatro passam a
-- respeitar quem consulta. Nenhuma coluna, nenhuma policy e nenhum dado mudam.
--
-- As quatro tabelas por tras mascaram o telefone na EXPRESSAO da view (`***RESTRITO***`
-- para quem nao e admin/manager), entao a mascara continua valendo: `auth.uid()` e
-- resolvido do JWT de quem consulta, nao do dono. E as policies de `lalamove_orders`
-- e `drivers` liberam `operator` e `viewer` inteiros, entao nao se perde linha.
--
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/, mesmo nome.

DO $$
DECLARE
  alvo text;
  achadas int := 0;
BEGIN
  FOREACH alvo IN ARRAY ARRAY[
    'lalamove_stops_operator_view',
    'notification_messages_operator_view',
    'orders_operator_view',
    'drivers_safe_view'
  ]
  LOOP
    IF to_regclass('public.' || alvo) IS NULL THEN
      RAISE EXCEPTION 'falta a visao %: aplique as migrations das visoes antes', alvo;
    END IF;

    EXECUTE format('ALTER VIEW public.%I SET (security_invoker = true)', alvo);
    achadas := achadas + 1;

    -- Confere na mesma transacao: qualquer sobra desfaz tudo.
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c
       WHERE c.oid = ('public.' || alvo)::regclass
         AND 'security_invoker=true' = ANY (c.reloptions)
    ) THEN
      RAISE EXCEPTION '%: a visao continua ignorando o RLS', alvo;
    END IF;
  END LOOP;

  IF achadas <> 4 THEN
    RAISE EXCEPTION 'esperava 4 visoes, ajustei %', achadas;
  END IF;
END
$$;