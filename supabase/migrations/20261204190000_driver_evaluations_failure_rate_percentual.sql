-- Etapa 087 (A-048): failure_rate em percentual, como a edge calcula e a UI exibe.
--
-- A constraint original (20260712113111_afc9cefc-*) exigia 0..1 (fracao), mas
-- supabase/functions/evaluate-driver/index.ts grava (failed / total) * 100.
-- Qualquer motorista com mais de 1% de falha violava o CHECK, o INSERT era
-- recusado e a avaliacao nunca aparecia em driver_evaluations (tabela estava
-- com 0 linhas em producao enquanto drivers.failure_rate ja e percentual).
--
-- Mesma unidade da constraint irma driver_evaluations_risk_score_range (0..100).
-- Conferido antes do apply: driver_evaluations tem 0 linhas, portanto nao existe
-- dado legado em fracao para converter.

ALTER TABLE public.driver_evaluations
  DROP CONSTRAINT IF EXISTS driver_evaluations_failure_rate_range;

ALTER TABLE public.driver_evaluations
  ADD CONSTRAINT driver_evaluations_failure_rate_range
  CHECK (failure_rate IS NULL OR (failure_rate >= 0 AND failure_rate <= 100));