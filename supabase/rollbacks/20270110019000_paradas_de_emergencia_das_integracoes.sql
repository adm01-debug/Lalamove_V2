-- Volta da 20270110019000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- As duas linhas somem, e a parada de emergencia volta a nao existir, como antes. Nenhuma chamada
-- muda de comportamento: sem a linha, o codigo le "integracao ligada", que e o estado de hoje.
DELETE FROM public.feature_flags
 WHERE name IN ('integracao_lalamove_ativa', 'integracao_zapp_ativa');