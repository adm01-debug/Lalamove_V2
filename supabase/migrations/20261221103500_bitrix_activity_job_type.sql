-- Etapa 118 do plano de mensageria: o job que leva a mensagem do ledger para a
-- timeline do card do SPA precisa de um tipo proprio.
--
-- Por que existe: `job_queue.type` e um CHECK fechado. Sem o valor novo o INSERT
-- do trigger falharia com 23514 e a mensagem nunca chegaria ao CRM — pior, o
-- erro aparece no meio de um UPDATE de `notification_messages`, derrubando a
-- propria gravacao do ledger (webhook do provedor receberia 500).
--
-- A lista abaixo e a de 20261209211000 (message_fallback, etapa 90) mais
-- `bitrix_activity`. Reaplicar nao muda nada: DROP + ADD em constraint.

ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_type_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_type_check
  CHECK (type IN ('webhook','notification','evaluation','bitrix_sync','email','whatsapp','slack','lalamove_sync','pod_fetch',
                  'geo_backfill','route_plan','eta_refresh','message_fallback','bitrix_activity'));

COMMENT ON CONSTRAINT job_queue_type_check ON public.job_queue IS
  'Espelha JobType em supabase/functions/job-worker/index.ts. bitrix_activity (etapa 118) leva notification_messages para a timeline do item do SPA 1690.';