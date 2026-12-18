-- Item 558 (AI-4.4r): o importador do histórico precisa de onde lembrar em que
-- ponto da paginação parou.
--
-- Sem isso, `bulk-import` recomeçava sempre do primeiro pedido: com `maxPages`
-- fixo em 10 (200 pedidos), o ciclo seguinte reescrevia o mesmo trecho e nunca
-- chegava ao fim dos ~7.740. O cursor vive na sessão UAPI porque é ela que
-- carrega o token com que a paginação é feita — trocou a sessão, o cursor
-- acompanha o contexto certo.
--
-- Formato gravado (montado em `lalamove_uapi_sessions.cursor_import`):
--   { last_id, total_imported, total_updated, total_pages, concluido, atualizado_em }
-- `concluido = true` faz o próximo ciclo recomeçar do início de propósito: o
-- upsert por `lalamove_id` não duplica, e reimportar é como se reconfere o que
-- já está gravado.

ALTER TABLE public.lalamove_uapi_sessions
  ADD COLUMN IF NOT EXISTS cursor_import jsonb;

COMMENT ON COLUMN public.lalamove_uapi_sessions.cursor_import IS
  'Progresso do bulk-import do histórico da UAPI: last_id do cursor, totais e se o histórico acabou (item 558).';
