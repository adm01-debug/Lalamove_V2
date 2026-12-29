-- Volta da 20270110016000. Fica fora de supabase/migrations para nunca ser aplicada em fila.
-- Desliga a entrada e o envio. Os pedidos guardados ficam: nenhuma tabela e apagada.
-- Antes, voltar a `lalamove-api` e a `job-worker` para a versao anterior.
DO $$
BEGIN
  IF to_regclass('cron.job') IS NOT NULL THEN
    PERFORM cron.unschedule(jobid) FROM cron.job WHERE jobname = 'eventos-despachante-1m';
  END IF;
END $$;
UPDATE public.corrida_automatica SET ligada = false WHERE id = 1;
DROP FUNCTION IF EXISTS public.eventos_tratador_do_sistema(uuid);
DROP FUNCTION IF EXISTS public.corrida_solicitada_receber(uuid, jsonb, jsonb);
DROP FUNCTION IF EXISTS public.corrida_solicitada_pendencias(jsonb);
DROP FUNCTION IF EXISTS public.corrida_automatica_definir(boolean, numeric);
DROP VIEW IF EXISTS public.corridas_solicitadas_lista;
-- O tipo novo da fila continua aceito: tirar recusaria a linha que ja existe.
