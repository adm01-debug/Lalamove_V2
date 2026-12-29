-- Item 151 (MB-046 / M4): o ETA do motorista precisa atualizar a cada 60 s, nao
-- a cada 5 min.
--
-- Estado anterior (conferido em producao em 19/12/2026): `refresh_geo_jobs`
-- usa `v_slot = to_char(now(),'YYYYMMDDHH24') || lpad((minute/5*5),2,'0')` e
-- portanto agenda no maximo um job por tracking por bloco de 5 minutos; o cron
-- `refresh-geo-jobs` roda em `1-59/5 * * * *`. `geo_settings.matrix.config`
-- ja tem `refresh_seconds = 60`, mas ninguem lia o valor.
--
-- O que muda: o slot passa a ser fechado em minuto (`YYYYMMDDHH24MI`) quando
-- `matrix.config.refresh_seconds <= 60`, e o cron passa a rodar a cada minuto.
-- Para `refresh_seconds` acima de 60 o slot continua fechado em 5 min, como
-- antes. O recálculo pago continua barrado no worker por `ETA_MIN_INTERVAL_MS`
-- (60 s) e `ETA_MIN_MOVED_M` (300 m) — `job-worker/index.ts:1008-1012` —, entao
-- o job extra por minuto nao vira chamada extra a API de rotas quando o
-- motorista nao andou.
--
-- Reversao: reexecutar `refresh_geo_jobs` de
-- 20261208130000_fila_geo_prioridade_e_vazao.sql e restaurar o cron para
-- `1-59/5 * * * *`.

CREATE OR REPLACE FUNCTION public.refresh_geo_jobs()
 RETURNS TABLE(eta_jobs integer, route_jobs integer)
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  r             RECORD;
  v_eta         integer := 0;
  v_route       integer := 0;
  v_refresh_s   integer;
  v_slot        text;
BEGIN
  -- Item 151: janela de refresh vem de `geo_settings.matrix.config`. Ausente ou
  -- acima de 60 s => mantem o bloco de 5 min do comportamento anterior.
  SELECT COALESCE(
           NULLIF(regexp_replace(COALESCE(config ->> 'refresh_seconds', ''), '\D', '', 'g'), '')::integer,
           300)
    INTO v_refresh_s
    FROM geo_settings
   WHERE function = 'matrix';

  IF COALESCE(v_refresh_s, 300) <= 60 THEN
    v_slot := to_char(now(), 'YYYYMMDDHH24MI');
  ELSE
    v_slot := to_char(now(), 'YYYYMMDDHH24') || lpad((extract(minute FROM now())::int / 5 * 5)::text, 2, '0');
  END IF;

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

-- Least privilege da funcao redefinida (mesma regra de
-- 20261228090000_revoke_execute_funcoes_internas_redefinidas.sql): o
-- CREATE OR REPLACE nao apaga os grants, mas o arquivo precisa declarar o
-- revoke de PUBLIC/anon/authenticated e o grant do service_role.
REVOKE ALL ON FUNCTION public.refresh_geo_jobs() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.refresh_geo_jobs() TO service_role;

-- Cron: atualiza o agendador existente (jobid 25, jobname `geo-jobs-refresh`)
-- em vez de criar outro. O bloco so agenda um novo se o job tiver sumido.
DO $$
DECLARE
  v_jobid bigint;
BEGIN
  SELECT jobid INTO v_jobid
    FROM cron.job
   WHERE jobname = 'geo-jobs-refresh'
      OR command ILIKE '%public.refresh_geo_jobs()%';

  IF v_jobid IS NOT NULL THEN
    PERFORM cron.alter_job(job_id := v_jobid, schedule := '* * * * *');
  ELSE
    PERFORM cron.schedule('geo-jobs-refresh', '* * * * *', 'SELECT public.refresh_geo_jobs();');
  END IF;
END
$$;
