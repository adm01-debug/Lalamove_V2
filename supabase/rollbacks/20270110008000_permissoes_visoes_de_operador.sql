-- Volta da 20270110008000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- O unico efeito a desfazer e perda de leitura, entao ela so repoe a leitura.
-- Nao repoe outras permissoes, de proposito: nenhuma tela ou funcao depende delas.
GRANT SELECT ON public.orders_operator_view TO authenticated;
