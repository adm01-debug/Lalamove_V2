-- Item 50 (geo_price_list Mapbox incompleta): isochrone e tilequery nasceram com
-- free_quota_month = 0 em 20261123130000, entao geo_usage_increment cobrava desde a
-- primeira chamada do mes.
--
-- Fonte: mapbox.com/pricing (consultado 2026-12-19):
--   Isochrone API: ate 100.000 requisicoes/mes gratis; depois US$ 2,00/1k.
--   Tilequery API: ate 100.000 requisicoes/mes gratis; depois US$ 1,50/1k.
-- O unit_cost do tilequery tambem estava em 2,00 (valor do isochrone/matrix).
--
-- REVERTER: UPDATE public.geo_price_list SET free_quota_month = 0, unit_cost_per_1000 = 2.00
--           WHERE provider = 'mapbox' AND sku IN ('isochrone', 'tilequery');

UPDATE public.geo_price_list
   SET free_quota_month   = 100000,
       note               = 'Isochrone API (por requisicao; 100k/mes gratis)',
       updated_at         = now()
 WHERE provider = 'mapbox' AND sku = 'isochrone';

UPDATE public.geo_price_list
   SET free_quota_month   = 100000,
       unit_cost_per_1000 = 1.50,
       note               = 'Tilequery API (por requisicao; 100k/mes gratis; US$ 1,50/1k acima)',
       updated_at         = now()
 WHERE provider = 'mapbox' AND sku = 'tilequery';
