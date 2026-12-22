-- ETA de 60s em vez de ate 5 min: o cron `geo-jobs-refresh` passa a rodar a
-- cada minuto e o slot de dedup do produtor geo deixa de ser bloco de 5 min.
--
-- Causa (medida em producao, 22/12/2026): `cron.job` jobid 25 esta com
-- schedule `1-59/5 * * * *`, entao qualquer posicao consultada espera ate 5
-- minutos para ganhar ETA -- e a tela mostra "calculando" nesse intervalo.
--
-- O corpo abaixo e o da geracao vigente em producao (`20261208130000`, Etapa
-- 219): prioridade 2 dos jobs geo e guards de GPS das ultimas 2 h. O que muda
-- e so o slot, que troca `HH24` + bloco de 5 min por `HH24MI`. O `DROP` existe
-- pelo mesmo motivo daquela migration: a geracao anterior devolvia outro
-- conjunto de colunas e CREATE OR REPLACE nao troca tipo de retorno.
--
-- A funcao nasce antes do `cron.alter_job`: se o cron falhar, o job continua no
-- agendamento antigo com uma funcao compativel.
--
-- Reversao:
--   SELECT cron.alter_job(25, schedule => '1-59/5 * * * *');

DROP FUNCTION IF EXISTS public.refresh_geo_jobs();
CREATE OR REPLACE FUNCTION public.refresh_geo_jobs()
RETURNS TABLE(eta_jobs integer, route_jobs integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  r       RECORD;
  v_eta   integer := 0;
  v_route integer := 0;
  v_slot  text := to_char(now(), 'YYYYMMDDHH24MI');
BEGIN
  -- Etapa 219: prioridade 2 (abaixo das notificacoes, que sao 3).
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
         p_priority   => 2,
         p_max_attempts => 2,
         p_dedup_key  => 'eta:' || r.id::text || ':' || v_slot
       ) IS NOT NULL THEN
      v_eta := v_eta + 1;
    END IF;
  END LOOP;

  FOR r IN
    SELECT t.id
      FROM active_tracking t
     WHERE t.tracking_status = 'ACTIVE'
       AND t.current_latitude IS NOT NULL
       AND t.current_longitude IS NOT NULL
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
         p_priority   => 2,
         p_max_attempts => 2,
         p_dedup_key  => 'route:' || r.id::text || ':' || v_slot
       ) IS NOT NULL THEN
      v_route := v_route + 1;
    END IF;
  END LOOP;

  RETURN QUERY SELECT v_eta, v_route;
END;
$function$;

REVOKE ALL ON FUNCTION public.refresh_geo_jobs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_geo_jobs() TO service_role;

COMMENT ON FUNCTION public.refresh_geo_jobs() IS
  'Enfileira eta_refresh e route_plan (rota velha/desvio) para tracking ativo com GPS nas ultimas 2 h, uma vez por minuto';

SELECT cron.alter_job(25, schedule => '* * * * *');
