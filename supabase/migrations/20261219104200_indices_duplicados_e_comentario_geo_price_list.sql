-- Indice duplicado em orders e comentario da tabela de precos.
--
-- `idx_orders_status` duplicava `idx_orders_status_created_at` (mesmo prefixo
-- `status`, ja coberto pelo indice composto que a query usa) e so custava
-- escrita. O comentario de `geo_price_list` documenta a origem do preco; a
-- tabela tinha ficado sem COMMENT.
--
-- Idempotente: DROP INDEX IF EXISTS + COMMENT (sobrescreve o mesmo texto).

DROP INDEX IF EXISTS public.idx_orders_status;

COMMENT ON TABLE public.geo_price_list IS
  'P-13: tabela de precos das APIs geo (isochrone/tilequery/matrix), com cota gratis, custo unitario e vigencia.';
