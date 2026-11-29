-- Etapa 138 (M-059): raio e ETA de aproximacao livres no banco.
--
-- O gatilho geo_evaluate_tracking compara a distancia com approach_radius_m
-- (COALESCE no pedido, senao geo_defaults). Um valor negativo nunca satisfaz a
-- comparacao e o aviso "motorista chegando" deixa de sair sem erro visivel; um
-- valor enorme dispara o aviso para toda a cidade. A edge ja recusa fora da
-- faixa (supabase/functions/_shared/schemas.ts), estas restricoes protegem
-- qualquer outro caminho de escrita (SQL manual, job, importacao).
--
-- Conferido em producao antes de aplicar: 0 linhas preenchidas e 0 fora da faixa.
--
-- Reversao:
--   ALTER TABLE public.lalamove_orders DROP CONSTRAINT IF EXISTS chk_order_approach_radius;
--   ALTER TABLE public.lalamove_orders DROP CONSTRAINT IF EXISTS chk_order_approach_eta;

ALTER TABLE public.lalamove_orders
  DROP CONSTRAINT IF EXISTS chk_order_approach_radius,
  ADD CONSTRAINT chk_order_approach_radius
    CHECK (approach_radius_m IS NULL OR (approach_radius_m BETWEEN 50 AND 5000));

ALTER TABLE public.lalamove_orders
  DROP CONSTRAINT IF EXISTS chk_order_approach_eta,
  ADD CONSTRAINT chk_order_approach_eta
    CHECK (approach_eta_min IS NULL OR (approach_eta_min BETWEEN 1 AND 60));

COMMENT ON CONSTRAINT chk_order_approach_radius ON public.lalamove_orders IS
  'Etapa 138: mesmos limites da edge (50..5000 m). NULL = herda geo_defaults.';
COMMENT ON CONSTRAINT chk_order_approach_eta ON public.lalamove_orders IS
  'Etapa 138: mesmos limites da edge (1..60 min). NULL = herda geo_defaults.';
