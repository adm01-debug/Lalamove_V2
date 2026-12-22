-- Cota Mapbox: a primeira chamada de isochrone/tilequery ja era cobrada.
--
-- Causa (medida em producao, 22/12/2026): as duas linhas de `geo_price_list`
-- estavam com `free_quota_month = 0`, entao o medidor de custo tratava toda
-- chamada como paga. Os outros SKUs Mapbox com faixa gratis (directions,
-- matrix, geocoding_temporary...) ficaram com 100000; isochrone e tilequery
-- ficaram em zero.
--
-- Idempotente: UPDATE pela chave logica (provider + sku).

UPDATE public.geo_price_list
   SET free_quota_month = 100000,
       note = left(coalesce(note, '') || ' | faixa gratis igualada aos demais SKUs (22/12/2026)', 500),
       updated_at = now()
 WHERE provider = 'mapbox'
   AND sku IN ('isochrone', 'tilequery');
