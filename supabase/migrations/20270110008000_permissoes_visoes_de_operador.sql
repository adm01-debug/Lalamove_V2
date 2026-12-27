-- Permissoes da visao `orders_operator_view`: leitura para quem esta logado.
-- Gravacao de pedido continua pela tabela `lalamove_orders`.
-- Rodar de novo da o mesmo resultado. Volta: supabase/rollbacks/20270110008000_permissoes_visoes_de_operador.sql

REVOKE ALL ON public.orders_operator_view FROM anon, authenticated;
GRANT SELECT ON public.orders_operator_view TO authenticated;

-- Confere o resultado na mesma transacao: qualquer sobra desfaz tudo.
DO $$
DECLARE
  papel text;
  acao text;
BEGIN
  FOREACH papel IN ARRAY ARRAY['anon', 'authenticated'] LOOP
    FOREACH acao IN ARRAY ARRAY['INSERT', 'UPDATE', 'DELETE', 'TRUNCATE', 'REFERENCES', 'TRIGGER'] LOOP
      IF has_table_privilege(papel, 'public.orders_operator_view', acao) THEN
        RAISE EXCEPTION 'orders_operator_view: % ainda tem %', papel, acao;
      END IF;
    END LOOP;
    -- Permissao dada coluna a coluna nao aparece em has_table_privilege.
    IF has_any_column_privilege(papel, 'public.orders_operator_view', 'INSERT, UPDATE, REFERENCES') THEN
      RAISE EXCEPTION 'orders_operator_view: % ainda tem permissao por coluna', papel;
    END IF;
  END LOOP;

  IF has_table_privilege('anon', 'public.orders_operator_view', 'SELECT') THEN
    RAISE EXCEPTION 'orders_operator_view: anon le';
  END IF;
  IF NOT has_table_privilege('authenticated', 'public.orders_operator_view', 'SELECT') THEN
    RAISE EXCEPTION 'orders_operator_view: authenticated ficou sem leitura';
  END IF;
END
$$;
