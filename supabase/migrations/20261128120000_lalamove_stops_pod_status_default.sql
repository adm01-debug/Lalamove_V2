-- Etapa 031 (docs/qa/05-PROGRESSO.md) — lalamove_stops.pod_status tinha DEFAULT 'NOT_REQUIRED'
-- (20251224181640:19) e a CHECK de 20260712112618:5 so aceita 'pending'|'delivered'|'failed'.
-- Como o unico escritor de paradas (lalamove-api/coordinates.ts:103-128) NAO envia pod_status,
-- toda parada nascia com o default proibido e o INSERT era recusado — o erro so era logado
-- (:128) e a parada simplesmente nao existia.
--
-- Efeito medido em Postgres 15 limpo, recriando a tabela como as migrations deixam:
--   INSERT sem pod_status -> ERROR: violates check constraint "lalamove_stops_pod_status_valid"
--                           DETAIL: Failing row contains (..., NOT_REQUIRED, ...)
--
-- Correcao: alinhar o DEFAULT ao vocabulario vivo. 'NOT_REQUIRED' fica permitido porque ESTE
-- valor ja existe nas linhas de producao: 20260723122332:67-82 faz o backfill tratando-o como
-- valor esperado de lalamove_stops, e o indice parcial de 20251224181640:102 e o COMMENT :120
-- tambem o usam. Por isso o problema em producao NAO e a constraint presa — e ela nunca ter
-- sido aplicada. A migration refaz os dois lados de forma coerente e idempotente.
--
-- Reverter:
--   DROP CONSTRAINT lalamove_stops_pod_status_valid;
--   ADD CONSTRAINT lalamove_stops_pod_status_valid
--     CHECK (pod_status IS NULL OR pod_status IN ('pending','delivered','failed'));
--   (o DEFAULT nao volta: ele e justamente o defeito)

-- 1. Default: 'NOT_REQUIRED' e um valor valido de "nao ha comprovante a entregar", e e o que o
--    indice parcial ja assume para as linhas antigas. Mantê-lo preserva a semantica original.
ALTER TABLE public.lalamove_stops
  ALTER COLUMN pod_status SET DEFAULT 'NOT_REQUIRED';

-- 2. CHECK: aceita os tres estados vivos MAIS 'NOT_REQUIRED'. A lista e a mesma de
--    lalamove_stop_proofs.pod_status (20260723122332:10), para as duas tabelas concordarem.
ALTER TABLE public.lalamove_stops
  DROP CONSTRAINT IF EXISTS lalamove_stops_pod_status_valid;

ALTER TABLE public.lalamove_stops
  ADD CONSTRAINT lalamove_stops_pod_status_valid
  CHECK (pod_status IS NULL OR pod_status IN ('NOT_REQUIRED', 'pending', 'delivered', 'failed'));

-- 3. Comentario alinhado ao vocabulario que o codigo realmente grava (minusculo) e ao novo valor
--    aceito. O texto anterior (:120) listava so as formas em maiusculo.
COMMENT ON COLUMN public.lalamove_stops.pod_status IS
  'Status do comprovante de entrega: NOT_REQUIRED (nenhum comprovante a entregar), pending, delivered, failed';