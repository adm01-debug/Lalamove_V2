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
-- O corpo e o de `20261126130000_geo_jobs_freshness.sql` (as guards de GPS das
-- ultimas 2 h e de rota velha continuam identicas); o que muda e o slot de dedup,
-- que passa a ter o minuto inteiro no lugar do bloco de 5.
--
-- Reversao:
--   SELECT cron.alter_job(25, schedule => '1-59/5 * * * *');

BEGIN;

CREATE OR REPLACE FUNCTION public.refresh_geo_jobs()
RETURNS TABLE(enqueued_eta integer, enqueued_route integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_eta   integer := 0;
  v_route integer := 0;
  -- Slot por minuto: o cron agora roda a cada minuto, entao cada passagem
  -- enfileira uma vez por minuto em vez de uma vez a cada 5.
  v_slot  text := to_char(now(), 'YYYYMMDDHH24MI');
  r       RECORD;
BEGIN
  -- ETA: tracking ativo com posicao conhecida nas ultimas 2 h
  FOR r IN
    SELECT t.id
      FROM active_tracking t
     WHERE t.tracking_status = 'ACTIVE'
       AND t.current_latitude IS NOT NULL
       AND t.current_longitude IS NOT NULL
       AND t.last_updated > now() - interval '2 hours'
  LOOP
    IF add_job(
         p_type       => 'eta_refresh',
         p_payload    => jsonb_build_object('trackingId', r.id),
         p_priority   => 6,
         p_max_attempts => 2,
         p_dedup_key  => 'eta:' || r.id::text || ':' || v_slot
       ) IS NOT NULL THEN
      v_eta := v_eta + 1;
    END IF;
  END LOOP;

  -- Rota: tracking ativo com posicao recente, sem rota, com rota velha, ou com desvio repetido
  FOR r IN
    SELECT t.id
      FROM active_tracking t
     WHERE t.tracking_status = 'ACTIVE'
       AND t.current_latitude IS NOT NULL
       AND t.current_longitude IS NOT NULL
       AND t.last_updated > now() - interval '2 hours'
       AND (
             t.expected_route IS NULL
          OR t.route_computed_at IS NULL
          OR t.route_computed_at < now() - interval '30 minutes'
          OR COALESCE(t.off_route_cycles, 0) >= 2
           )
       AND (t.route_computed_at IS NULL OR t.route_computed_at < now() - interval '5 minutes')
  LOOP
    IF add_job(
         p_type       => 'route_plan',
         p_payload    => jsonb_build_object('trackingId', r.id),
         p_priority   => 6,
         p_max_attempts => 2,
         p_dedup_key  => 'route:' || r.id::text || ':' || v_slot
       ) IS NOT NULL THEN
      v_route := v_route + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_eta, v_route;
END;
$$;

REVOKE ALL ON FUNCTION public.refresh_geo_jobs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_geo_jobs() TO service_role;

COMMENT ON FUNCTION public.refresh_geo_jobs() IS
  'Enfileira eta_refresh e route_plan (rota velha/desvio) para tracking ativo com GPS nas ultimas 2 h, uma vez por minuto';

SELECT cron.alter_job(25, schedule => '* * * * *');

COMMIT;
