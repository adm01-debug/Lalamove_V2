-- Etapa 232 — remove tres indices redundantes (B-032).
--
-- Cada um duplica o prefixo de um indice unico/composto que ja existe,
-- entao nao atende consulta nenhuma que o outro nao atenda, e custa
-- escrita (webhook_events recebe todos os eventos da Lalamove) e disco.
-- Conferido em producao (2026-12-04) que nenhum dos tres e dono de constraint:
--   select conindid::regclass from pg_constraint where conindid = to_regclass('public.<nome>')  -- vazio
--
-- Os dois indices citados no achado original (idx_orders_lalamove_id,
-- idx_drivers_lalamove_id) ja foram removidos em 20260813143344:11 e
-- 20260723174458:4 — nao entram aqui.

-- 1) webhook_events(event_type): idx_webhook_events_event_type_received_at
--    (event_type, received_at DESC) cobre o prefixo.
DROP INDEX IF EXISTS public.idx_webhooks_type;

-- 2) contract_version_usage_monthly(usage_month): o indice cover cobre a
--    mesma coluna e ainda inclui contract_version e request_count.
DROP INDEX IF EXISTS public.idx_contract_version_usage_monthly_month;

-- 3) lalamove_order_replacements(previous_lalamove_id): prefixo do UNIQUE
--    lalamove_order_replacements_pair_unique (previous_lalamove_id, new_lalamove_id)
--    — este e o indice que garante o par unico e FICA.
DROP INDEX IF EXISTS public.idx_order_replacements_prev_id;