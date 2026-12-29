-- Desfaz 20270110011000. So tira o que essa migration deu: o SELECT de tabela que ela
-- concedeu nas tres tabelas base das visoes `security_invoker = true`. Sem isso a volta
-- deixava o acesso de tabela para tras e a comparacao com o original acusava sobra.
-- O grant de COLUNA que existia antes continua: o REVOKE e so do privilegio de tabela.
--
-- A visao continua existindo (quem a criou e a 010000) e volta a dar 42501, que e o
-- estado de antes da 011000. Confira com
--   has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT').
REVOKE SELECT ON TABLE public.lalamove_stops FROM authenticated;
REVOKE SELECT ON TABLE public.notification_messages FROM authenticated;
REVOKE SELECT ON TABLE public.lalamove_orders FROM authenticated;

DO $$
BEGIN
  IF has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT')
     OR has_table_privilege('authenticated', 'public.notification_messages', 'SELECT')
     OR has_table_privilege('authenticated', 'public.lalamove_orders', 'SELECT') THEN
    RAISE EXCEPTION 'a volta nao tirou o SELECT de tabela das tres tabelas base';
  END IF;
END
$$;
