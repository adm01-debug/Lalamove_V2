-- Itens 254 (AI-12.2-idx) e 249 (P-13) do
-- docs/auditorias/orfaos-e-pendencias-2026-12-14/itens.csv.
--
-- 254 — indice duplicado. `idx_orders_status` (status) e prefixo exato de
-- `idx_lalamove_orders_status_created` (status, created_at DESC), criado em
-- 20251224143803:270 e nunca removido; conferido em producao em 19/12/2026:
-- os dois existem em `lalamove_orders`. `idx_orders_status_created` atende
-- qualquer consulta que use so `status`. O item tambem pede unique em
-- `webhook_events.event_id`: a deduplicacao de webhook ja e feita por
-- `idx_webhook_events_idempotency_key` (unique parcial, conferido em producao)
-- e `event_id` nao tem consumidor em src/, supabase/functions/ nem scripts/ —
-- nada a criar.
--
-- 249 — `public.geo_price_list` e a unica tabela geo sem COMMENT ON TABLE
-- (as demais sao comentadas em 20261122130100_geo_foundation.sql).
--
-- Reversao: `CREATE INDEX idx_orders_status ON public.lalamove_orders(status);`
-- e `COMMENT ON TABLE public.geo_price_list IS NULL;`

DROP INDEX IF EXISTS public.idx_orders_status;

COMMENT ON TABLE public.geo_price_list IS
  'Tabela de precos por provedor e SKU geo (colunas provider, sku, free_quota_month, unit_cost_per_1000). Usada pelo painel de custo de mapas e pelo orcamento geo; valores conferidos contra producao em 19/12/2026.';
