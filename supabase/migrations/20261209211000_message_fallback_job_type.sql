-- ============================================================================
-- Etapa 90 do plano de mensageria: tipo de job `message_fallback`.
--
-- Por que existe: o fallback temporizado WhatsApp -> SMS precisa de um job com
-- prazo (`sms_fallback_after_min`). O `job_queue.type` e um CHECK fechado e o
-- `job-worker` tem switch exaustivo com `never`, entao sem esta migration o
-- agendamento em `notify-driver.ts` falha com 23514 e o SMS de contingencia
-- nunca sai.
--
-- Mudanca de contrato: APENAS ADITIVA. O CHECK e recriado com a mesma lista da
-- `20261122130100_geo_foundation.sql` mais o valor novo — nenhuma linha
-- existente passa a ser invalida e nada e apagado.
--
-- Idempotente: DROP IF EXISTS + ADD, para rodar em banco com drift e em
-- `db reset` limpo.
-- ============================================================================

ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_type_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_type_check
  CHECK (type IN ('webhook','notification','evaluation','bitrix_sync','email','whatsapp','slack','lalamove_sync','pod_fetch',
                  'geo_backfill','route_plan','eta_refresh','message_fallback'));

COMMENT ON CONSTRAINT job_queue_type_check ON public.job_queue IS
  'Espelha JobType em supabase/functions/job-worker/index.ts. message_fallback (etapa 90) reenvia por SMS quando o WhatsApp nao confirmou entrega em sms_fallback_after_min.';