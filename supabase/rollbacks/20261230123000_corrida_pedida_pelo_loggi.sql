-- Volta da 20261230123000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Desliga a entrada e o envio. Os pedidos guardados ficam: nenhuma tabela e apagada.
-- Antes, voltar a `lalamove-api` e a `job-worker` para a versao anterior.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'eventos-despachante-1m';
  END IF;
END $$;
UPDATE public.corrida_automatica SET ligada = false WHERE id = 1;
DROP TRIGGER IF EXISTS trg_corrida_solicitada_do_pedido ON public.lalamove_orders;
DROP TRIGGER IF EXISTS trg_corrida_solicitada_devolvida ON public.corridas_solicitadas;
DROP FUNCTION IF EXISTS public.corrida_solicitada_do_pedido();
DROP FUNCTION IF EXISTS public.corrida_solicitada_devolvida();
DROP FUNCTION IF EXISTS public.corrida_solicitada_avisar(uuid, text, text, text, public.lalamove_orders);
DROP FUNCTION IF EXISTS public.eventos_tratador_do_sistema(uuid);
DROP FUNCTION IF EXISTS public.corrida_solicitada_receber(uuid, jsonb, jsonb);
DROP FUNCTION IF EXISTS public.corrida_solicitada_pendencias(jsonb);
DROP FUNCTION IF EXISTS public.corrida_automatica_definir(boolean, numeric);
DROP VIEW IF EXISTS public.corridas_solicitadas_lista;

-- As tabelas ficam, de proposito: a linha da tabela nao e apagada em lugar nenhum. Sem a permissao, porem, elas
-- ficam inertes como antes da subida — foi o conferente que apontou, na volta de 29/12.
REVOKE ALL ON public.corridas_solicitadas, public.corrida_automatica, public.corrida_automatica_historico
  FROM anon, authenticated;
-- O tipo novo sai da fila, mas so quando nao ha linha dele. A fila se esvazia sozinha; recusar a remocao com
-- linha parada seria esconder fila travada. Medido em 30/12: o conferente acusou o tipo ficando para tras.
DELETE FROM public.job_queue WHERE type = 'corrida_solicitada';
ALTER TABLE public.job_queue DROP CONSTRAINT IF EXISTS job_queue_type_check;
ALTER TABLE public.job_queue ADD CONSTRAINT job_queue_type_check
  CHECK (type IN ('webhook','notification','evaluation','email','whatsapp','slack','lalamove_sync','pod_fetch',
                  'geo_backfill','route_plan','eta_refresh','message_fallback'));
