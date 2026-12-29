-- Desfaz 20270110011000. So tira o que essa migration deu; se outra coisa ja lia a
-- tabela por tabela, o REVOKE nao devolve o estado fino do ACL de coluna, entao confira
-- antes com has_table_privilege('authenticated', 'public.lalamove_stops', 'SELECT').
REVOKE SELECT ON TABLE public.lalamove_stops FROM authenticated;
REVOKE SELECT ON TABLE public.notification_messages FROM authenticated;
