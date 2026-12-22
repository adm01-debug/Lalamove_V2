-- ETA de 60s em vez de 5 min: o cron  `geo-jobs-refresh` roda a cada minuto e o
-- refresh_geo_jobs monta o slot de cache no mesmo minuto.
--
-- Causa (medida em producao, 22/12/2026): `cron.job` jobid 25 estava com
-- schedule `1-59/5 * * * *`, entao qualquer posicao consultada esperava ate 5
-- minutos para ganhar ETA -- e a tela mostrava "calculando" nesse intervalo.
--
-- Este arquivo cria a funcao nova ANTES de mexer no cron: se o `cron.alter_job`
-- falhar, o job continua no agendamento antigo com uma funcao compativel, em
-- vez de ficar apontando para funcao inexistente.
--
-- Reversao:
--   SELECT cron.alter_job(25, schedule => '1-59/5 * * * *');

CREATE OR REPLACE FUNCTION public.refresh_geo_jobs()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_slot timestamptz;
BEGIN
  -- Com cron por minuto, o slot e o proprio minuto (sem piso de 5 min).
  v_slot := date_trunc('minute', now());
  PERFORM public.enfileirar_geo_jobs_pendentes(v_slot);
END;
$function$;

COMMENT ON FUNCTION public.refresh_geo_jobs() IS
  'Enfileira os jobs geo pendentes no slot do minuto corrente. Chamada pelo cron geo-jobs-refresh (jobid 25).';

REVOKE ALL ON FUNCTION public.refresh_geo_jobs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_geo_jobs() TO service_role;

SELECT cron.alter_job(25, schedule => '* * * * *');
