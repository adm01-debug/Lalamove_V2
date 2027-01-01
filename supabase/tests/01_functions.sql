-- GERADO por supabase/tests/run.sh — nao editar a mao.
-- Funcoes reais copiadas das migrations, sem alteracao de logica.

-- geo_haversine_m <- 20261122130100_geo_foundation.sql
CREATE OR REPLACE FUNCTION public.geo_haversine_m(
  lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
RETURNS double precision LANGUAGE sql IMMUTABLE PARALLEL SAFE AS $$
  SELECT 2 * 6371008.8 * asin( LEAST(1.0, sqrt(
      power(sin(radians(lat2 - lat1) / 2), 2)
    + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)
  )));
$$;

-- geo_point_to_segment_m <- 20261122130100_geo_foundation.sql
CREATE OR REPLACE FUNCTION public.geo_point_to_segment_m(
  plat double precision, plng double precision,
  alat double precision, alng double precision,
  blat double precision, blng double precision)
RETURNS double precision LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
DECLARE
  k    double precision := cos(radians(plat));
  v_ax double precision := (alng - plng) * k;
  v_ay double precision := (alat - plat);
  v_bx double precision := (blng - plng) * k;
  v_by double precision := (blat - plat);
  v_dx double precision;
  v_dy double precision;
  len2 double precision;
  t    double precision;
  cx   double precision;
  cy   double precision;
BEGIN
  v_dx := v_bx - v_ax; v_dy := v_by - v_ay;
  len2 := v_dx*v_dx + v_dy*v_dy;
  IF len2 = 0 THEN
    RETURN geo_haversine_m(plat, plng, alat, alng);
  END IF;
  t := GREATEST(0, LEAST(1, -(v_ax*v_dx + v_ay*v_dy) / len2));
  cx := v_ax + t*v_dx; cy := v_ay + t*v_dy;
  RETURN geo_haversine_m(plat, plng, plat + cy, plng + cx / k);
END; $$;

-- geo_point_to_polyline_m <- 20261122130100_geo_foundation.sql
CREATE OR REPLACE FUNCTION public.geo_point_to_polyline_m(
  plat double precision, plng double precision, polyline jsonb)
RETURNS double precision LANGUAGE plpgsql IMMUTABLE PARALLEL SAFE AS $$
DECLARE
  n     integer;
  i     integer;
  best  double precision := NULL;
  d     double precision;
  a     jsonb; b jsonb;
BEGIN
  IF polyline IS NULL OR jsonb_typeof(polyline) <> 'array' THEN RETURN NULL; END IF;
  n := jsonb_array_length(polyline);
  IF n = 0 THEN RETURN NULL; END IF;
  IF n = 1 THEN
    a := polyline->0;
    RETURN geo_haversine_m(plat, plng, (a->>'lat')::double precision, (a->>'lng')::double precision);
  END IF;
  FOR i IN 0 .. n-2 LOOP
    a := polyline->i; b := polyline->(i+1);
    d := geo_point_to_segment_m(plat, plng,
           (a->>'lat')::double precision, (a->>'lng')::double precision,
           (b->>'lat')::double precision, (b->>'lng')::double precision);
    IF best IS NULL OR d < best THEN best := d; END IF;
  END LOOP;
  RETURN best;
END; $$;

-- geo_emit_event <- 20261122130100_geo_foundation.sql
CREATE OR REPLACE FUNCTION public.geo_emit_event(
  p_order_id uuid, p_driver_id uuid, p_event public.alert_type, p_stop_index integer,
  p_lat numeric, p_lng numeric, p_distance_m numeric, p_eta_min integer,
  p_title text, p_message text, p_enqueue boolean, p_metadata jsonb)
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_event_id uuid;
  v_alert_id uuid;
  v_job_id   uuid;
BEGIN
  INSERT INTO order_geo_events (order_id, event_type, stop_index, driver_lat, driver_lng, distance_m, eta_min, payload,
                                notification_status)
  VALUES (p_order_id, p_event, p_stop_index, p_lat, p_lng, p_distance_m, p_eta_min, p_metadata,
          CASE WHEN p_enqueue THEN 'queued' ELSE 'skipped' END)
  ON CONFLICT (order_id, event_type, stop_index) DO NOTHING
  RETURNING id INTO v_event_id;

  IF v_event_id IS NULL THEN RETURN NULL; END IF;   -- ja disparado

  INSERT INTO alerts (type, severity, title, message, order_id, driver_id, metadata)
  VALUES (p_event, 'INFO', p_title, p_message, p_order_id, p_driver_id,
          p_metadata || jsonb_build_object('geo_event_id', v_event_id, 'distance_m', p_distance_m, 'eta_min', p_eta_min))
  RETURNING id INTO v_alert_id;

  IF p_enqueue THEN
    v_job_id := add_job(
      'notification',
      jsonb_build_object(
        'alert_id', v_alert_id, 'type', p_event::text, 'severity', 'INFO',
        'title', p_title, 'message', p_message,
        'order_id', p_order_id, 'driver_id', p_driver_id,
        'metadata', p_metadata || jsonb_build_object('geo_event_id', v_event_id, 'distance_m', p_distance_m, 'eta_min', p_eta_min)
      ),
      3, 3,
      'geo:' || p_order_id::text || ':' || p_event::text || ':' || p_stop_index::text,
      jsonb_build_object('source', 'geo_trigger'));
  END IF;

  UPDATE order_geo_events SET alert_id = v_alert_id, job_id = v_job_id WHERE id = v_event_id;
  RETURN v_event_id;
END; $$;

-- add_job <- 20261219120000_agenda_job_para_o_futuro.sql
CREATE OR REPLACE FUNCTION public.add_job(
  p_type text,
  p_payload jsonb,
  p_priority integer DEFAULT 5,
  p_max_attempts integer DEFAULT 3,
  p_dedup_key text DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb,
  p_run_at timestamptz DEFAULT NULL
)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE v_job_id uuid;
BEGIN
  IF p_dedup_key IS NOT NULL THEN
    SELECT id INTO v_job_id FROM job_queue
      WHERE dedup_key = p_dedup_key AND status IN ('PENDING','PROCESSING') LIMIT 1;
    IF v_job_id IS NOT NULL THEN RETURN v_job_id; END IF;
  END IF;
  INSERT INTO job_queue (type, payload, priority, max_attempts, dedup_key, metadata, created_by, next_retry_at)
    VALUES (p_type, p_payload, p_priority, p_max_attempts, p_dedup_key, p_metadata, auth.uid(), p_run_at)
    RETURNING id INTO v_job_id;
  RETURN v_job_id;
END; $$;

-- mark_job_failed <- 20261122120200_job_queue_system.sql
CREATE OR REPLACE FUNCTION public.mark_job_failed(p_job_id uuid, p_error_message text, p_error_stack text DEFAULT NULL)
RETURNS boolean LANGUAGE plpgsql SET search_path = public AS $$
DECLARE v_job record; v_backoff integer;
BEGIN
  SELECT * INTO v_job FROM job_queue WHERE id=p_job_id AND status IN ('PROCESSING','PENDING');
  IF NOT FOUND THEN RETURN false; END IF;
  v_job.attempts := v_job.attempts + 1;
  IF v_job.attempts >= v_job.max_attempts THEN
    UPDATE job_queue SET status='FAILED', attempts=v_job.attempts, error_message=p_error_message,
      error_stack=p_error_stack, completed_at=now(), updated_at=now() WHERE id=p_job_id;
  ELSE
    v_backoff := POWER(2, v_job.attempts)::integer;
    UPDATE job_queue SET status='PENDING', attempts=v_job.attempts, error_message=p_error_message,
      error_stack=p_error_stack, next_retry_at = now() + (v_backoff || ' seconds')::interval, updated_at=now()
      WHERE id=p_job_id;
  END IF;
  RETURN true;
END; $$;

-- enfileirar_job <- 20261219120000_agenda_job_para_o_futuro.sql
CREATE OR REPLACE FUNCTION public.enfileirar_job(
  p_type text,
  p_payload jsonb,
  p_priority integer DEFAULT 5,
  p_max_attempts integer DEFAULT 3,
  p_run_at timestamptz DEFAULT NULL,
  p_metadata jsonb DEFAULT '{}'::jsonb
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_tipos text[] := ARRAY['webhook','notification','evaluation','bitrix_sync','email','whatsapp','slack',
                           'lalamove_sync','pod_fetch','geo_backfill','route_plan','eta_refresh',
                           'message_fallback','bitrix_activity'];
  -- Tipos que disparam envio externo ou URL escolhida pelo solicitante.
  v_tipos_so_admin text[] := ARRAY['webhook','notification','email','whatsapp','slack'];
  v_eh_admin boolean;
  v_eh_gerente boolean;
  v_id uuid;
BEGIN
  v_eh_admin := public.has_role(auth.uid(), 'admin'::public.app_role);
  v_eh_gerente := public.has_role(auth.uid(), 'manager'::public.app_role);

  IF NOT (v_eh_admin OR v_eh_gerente) THEN
    RETURN jsonb_build_object('created', false, 'reason', 'sem_permissao');
  END IF;

  -- Lista identica ao CHECK de job_queue.type: falhar aqui com mensagem clara
  -- e melhor que o 23514 chegar sem contexto no painel.
  IF NOT (p_type = ANY (v_tipos)) THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_invalido', 'type', p_type);
  END IF;

  IF p_type = ANY (v_tipos_so_admin) AND NOT v_eh_admin THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_requer_admin', 'type', p_type);
  END IF;

  -- `webhooks`/`notification` levam URL e corpo livre; so admin enfileira.
  IF p_type = 'webhook'
     AND jsonb_typeof(p_payload -> 'url') = 'string'
     AND NOT v_eh_admin THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_requer_admin', 'type', p_type);
  END IF;

  IF p_payload IS NULL OR jsonb_typeof(p_payload) <> 'object' THEN
    RETURN jsonb_build_object('created', false, 'reason', 'payload_invalido');
  END IF;

  IF p_metadata IS NOT NULL AND jsonb_typeof(p_metadata) <> 'object' THEN
    RETURN jsonb_build_object('created', false, 'reason', 'metadata_invalido');
  END IF;

  -- `metadata.webhook_url` escolhe o destino do aviso de desfecho (trigger de
  -- 20261219140000). Mesma trava de la: destino arbitrario so para admin. Sem
  -- isso a tela viraria SSRF pela RPC, que roda como o solicitante.
  IF NULLIF(btrim(COALESCE(p_metadata ->> 'webhook_url', '')), '') IS NOT NULL
     AND NOT v_eh_admin THEN
    RETURN jsonb_build_object('created', false, 'reason', 'tipo_requer_admin', 'type', p_type);
  END IF;

  INSERT INTO public.job_queue (type, payload, priority, max_attempts, created_by, metadata, next_retry_at)
  VALUES (
    p_type,
    p_payload,
    LEAST(GREATEST(COALESCE(p_priority, 5), 1), 10),
    LEAST(GREATEST(COALESCE(p_max_attempts, 3), 1), 10),
    auth.uid(),
    COALESCE(p_metadata, '{}'::jsonb),
    p_run_at
  )
  RETURNING id INTO v_id;

  RETURN jsonb_build_object('created', true, 'id', v_id);
END;
$function$;

-- retry_job <- 20261231130000_retry_job_manual.sql
CREATE OR REPLACE FUNCTION public.retry_job(p_job_id uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $fn$
DECLARE
  v_status text;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RETURN jsonb_build_object('retried', false, 'reason', 'sem_permissao');
  END IF;

  SELECT status INTO v_status FROM public.job_queue WHERE id = p_job_id;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('retried', false, 'reason', 'nao_encontrado');
  END IF;

  -- Job em andamento nao e reenviado: duplicaria o trabalho do job-worker.
  IF v_status NOT IN ('FAILED', 'CANCELLED') THEN
    RETURN jsonb_build_object('retried', false, 'reason', 'em_andamento', 'status', v_status);
  END IF;

  UPDATE public.job_queue
     SET status        = 'PENDING',
         attempts      = 0,
         error_message = NULL,
         error_stack   = NULL,
         completed_at  = NULL,
         next_retry_at = now(),
         updated_at    = now()
   WHERE id = p_job_id;

  RETURN jsonb_build_object('retried', true, 'status', 'PENDING');
END;
$fn$;

-- process_job_queue <- 20261231140000_process_job_queue_stale_attempts.sql
CREATE OR REPLACE FUNCTION public.process_job_queue(p_limit integer DEFAULT 10)
RETURNS TABLE(processed integer, requeued integer)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  v_job       RECORD;
  v_processed integer := 0;
  v_requeued  integer := 0;
  v_failed    integer := 0;
  v_skipped   integer := 0;
  v_tipo      text;
  v_tipos     integer;
  v_reserva   integer;
  v_key       text;
  v_start     TIMESTAMPTZ := clock_timestamp();
  v_url       text := 'https://iecgydonctmabiijadsf.supabase.co/functions/v1';
BEGIN
  SELECT decrypted_secret INTO v_key
    FROM vault.decrypted_secrets WHERE name = 'dispatcher_key' LIMIT 1;

  WITH stale AS (
    UPDATE job_queue
       SET attempts = attempts + 1,
           status = CASE WHEN attempts + 1 >= max_attempts THEN 'FAILED' ELSE 'PENDING' END,
           next_retry_at = now(),
           error_message = COALESCE(error_message,
             'Requeued by process_job_queue: stuck in PROCESSING > 10 min'),
           completed_at = CASE WHEN attempts + 1 >= max_attempts THEN now() ELSE completed_at END,
           updated_at = now()
     WHERE status = 'PROCESSING'
       AND started_at < now() - interval '10 minutes'
    RETURNING 1
  )
  SELECT count(*) INTO v_requeued FROM stale;

  -- Etapa 219: fila de um so tipo, entao a fila inteira dele (nada a reservar).
  SELECT count(DISTINCT type) INTO v_tipos
    FROM job_queue
   WHERE status = 'PENDING'
     AND (next_retry_at IS NULL OR next_retry_at <= now());

  FOR v_tipo IN SELECT DISTINCT type FROM get_next_jobs(p_limit) LOOP
    v_reserva := CASE WHEN COALESCE(v_tipos, 1) > 1 THEN GREATEST(p_limit / 4, 1) ELSE p_limit END;

    FOR v_job IN SELECT * FROM get_next_jobs(v_reserva, ARRAY[v_tipo]) LOOP
      IF NOT mark_job_processing(v_job.id) THEN
        v_skipped := v_skipped + 1;
        CONTINUE;
      END IF;

      IF v_key IS NULL THEN
        v_failed := v_failed + 1;
        RAISE WARNING 'process_job_queue: vault.dispatcher_key ausente; job % ficou em PROCESSING', v_job.id;
        CONTINUE;
      END IF;

      PERFORM net.http_post(
        url := v_url || '/job-worker',
        headers := jsonb_build_object(
          'Content-Type','application/json',
          'apikey', v_key,
          'Authorization','Bearer ' || v_key
        ),
        body := jsonb_build_object(
          'jobId',   v_job.id,
          'type',    v_job.type,
          'payload', v_job.payload,
          'metadata',v_job.metadata
        ),
        timeout_milliseconds := 25000
      );

      v_processed := v_processed + 1;
    END LOOP;
  END LOOP;

  INSERT INTO public.job_queue_processing_log
    (processed, succeeded, failed, skipped, duration_ms, metadata)
  VALUES (
    v_processed + v_skipped + v_failed,
    v_processed,
    v_failed,
    v_skipped,
    EXTRACT(MILLISECONDS FROM clock_timestamp() - v_start)::INTEGER,
    jsonb_build_object('requeued', v_requeued, 'limit', p_limit)
  );

  RETURN QUERY SELECT v_processed, v_requeued;
END;
$function$;

-- geo_evaluate_tracking <- 20261231120000_geo_status_live_vocabulary.sql
CREATE OR REPLACE FUNCTION public.geo_evaluate_tracking()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  o             record;
  d             record;
  v_status      text;
  v_stop_lat    double precision;
  v_stop_lng    double precision;
  v_last_index  integer;
  v_dist        double precision;
  v_radius      integer;
  v_eta_min     integer;
  v_arrived_m   integer;
  v_off_m       integer;
  v_notify_del  boolean;
  v_meta        jsonb;
  v_driver_name text;
  v_eta_at      timestamptz;
  v_late_limit  timestamptz;
BEGIN
  -- so posicoes novas de tracking ativo
  IF NEW.tracking_status IS DISTINCT FROM 'ACTIVE' THEN RETURN NEW; END IF;
  IF NEW.current_latitude IS NULL OR NEW.current_longitude IS NULL THEN RETURN NEW; END IF;
  IF TG_OP = 'UPDATE'
     AND NEW.current_latitude = OLD.current_latitude AND NEW.current_longitude = OLD.current_longitude
     AND NEW.eta_minutes IS NOT DISTINCT FROM OLD.eta_minutes
     AND NEW.next_stop_index = OLD.next_stop_index THEN
    RETURN NEW;   -- nada relevante mudou
  END IF;

  SELECT * INTO d FROM geo_defaults WHERE id = true;

  SELECT id, status::text AS status_enum, lalamove_status, lalamove_id,
         pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
         pickup_address, delivery_address, scheduled_at, share_link,
         driver_name, driver_plate, pickup_contact_name, pickup_contact_phone, supplier_contact, auto_notify_supplier,
         approach_radius_m, approach_eta_min, notify_delivery_contact
    INTO o
    FROM lalamove_orders WHERE id = NEW.order_id;
  IF o.id IS NULL THEN RETURN NEW; END IF;

  v_status     := COALESCE(o.lalamove_status, o.status_enum);
  v_radius     := COALESCE(o.approach_radius_m, d.approach_radius_m);
  v_eta_min    := COALESCE(o.approach_eta_min,  d.approach_eta_min);
  v_arrived_m  := d.arrived_radius_m;
  v_off_m      := d.off_route_threshold_m;
  v_notify_del  := COALESCE(o.notify_delivery_contact, d.notify_delivery_contact);
  v_driver_name := COALESCE(o.driver_name, 'o motorista');

  -- ultima parada conhecida do pedido (fallback: 1 = coleta + entrega)
  SELECT COALESCE(MAX(stop_index), 1) INTO v_last_index
    FROM lalamove_stops WHERE order_id = o.id;
  IF v_last_index IS NULL THEN v_last_index := 1; END IF;

  -- Coordenada da proxima parada: lalamove_stops[next_stop_index], fallback nas colunas do pedido
  SELECT latitude, longitude INTO v_stop_lat, v_stop_lng
    FROM lalamove_stops WHERE order_id = o.id AND stop_index = NEW.next_stop_index LIMIT 1;
  IF v_stop_lat IS NULL THEN
    IF NEW.next_stop_index = 0 THEN
      v_stop_lat := o.pickup_latitude;  v_stop_lng := o.pickup_longitude;
    ELSE
      v_stop_lat := o.delivery_latitude; v_stop_lng := o.delivery_longitude;
    END IF;
  END IF;

  IF v_stop_lat IS NOT NULL AND v_stop_lng IS NOT NULL THEN
    v_dist := geo_haversine_m(NEW.current_latitude, NEW.current_longitude, v_stop_lat, v_stop_lng);
    NEW.distance_to_next_stop_m := round(v_dist::numeric, 1);
    NEW.near_stop_cycles := CASE WHEN v_dist <= v_arrived_m THEN COALESCE(OLD.near_stop_cycles, 0) + 1 ELSE 0 END;
  ELSE
    v_dist := NULL;
    NEW.distance_to_next_stop_m := NULL;
  END IF;

  IF NEW.expected_route IS NOT NULL THEN
    NEW.distance_to_route_m := round(geo_point_to_polyline_m(NEW.current_latitude, NEW.current_longitude, NEW.expected_route)::numeric, 1);
    IF NEW.distance_to_route_m IS NOT NULL THEN
      NEW.is_on_route := NEW.distance_to_route_m <= v_off_m;
      NEW.off_route_cycles := CASE WHEN NEW.is_on_route THEN 0 ELSE COALESCE(OLD.off_route_cycles, 0) + 1 END;
    END IF;
  END IF;

  IF v_dist IS NULL THEN RETURN NEW; END IF;   -- sem coordenada da parada nao ha evento

  v_meta := jsonb_build_object(
    'order_ref', o.lalamove_id, 'driver_name', o.driver_name, 'driver_plate', o.driver_plate,
    'share_link', o.share_link, 'pickup_address', o.pickup_address, 'delivery_address', o.delivery_address,
    'recipients', CASE
        WHEN NEW.next_stop_index = 0 THEN jsonb_build_array(jsonb_build_object(
            'role', 'pickup_contact', 'channel', 'whatsapp',
            'name', COALESCE(o.pickup_contact_name, o.supplier_contact),
            -- D1 (etapa 59): pickup_contact_phone -> supplier_contact (só com
            -- auto_notify_supplier) -> lalamove_stops[0].contact_phone. Sem o
            -- supplier_contact aqui, pedido que só tem fornecedor cadastrado
            -- montava destinatário com nome e to=null.
            'to',   COALESCE(
                      o.pickup_contact_phone,
                      CASE WHEN o.auto_notify_supplier THEN o.supplier_contact ELSE NULL END,
                      (SELECT contact_phone FROM lalamove_stops WHERE order_id = o.id AND stop_index = 0 LIMIT 1))))
        ELSE jsonb_build_array(jsonb_build_object(
            'role', 'delivery_contact', 'channel', 'whatsapp',
            'name', (SELECT contact_name  FROM lalamove_stops WHERE order_id = o.id AND stop_index = NEW.next_stop_index LIMIT 1),
            'to',   (SELECT contact_phone FROM lalamove_stops WHERE order_id = o.id AND stop_index = NEW.next_stop_index LIMIT 1)))
      END);

  -- ---------------- ETAPA 50: ETA_DELAY ----------------
  -- Previsao de chegada = agora + eta_minutes; compara com scheduled_at + tolerancia.
  -- So faz sentido com ETA conhecido e pedido agendado. `order_geo_events` tem
  -- UNIQUE(order_id, event_type, stop_index): 1 aviso por parada, mesmo com o motorista
  -- atrasando mais ao longo do trajeto.
  IF o.scheduled_at IS NOT NULL
     AND NEW.eta_minutes IS NOT NULL
     AND v_status IN ('ON_GOING', 'MATCHED', 'ASSIGNING_DRIVER', 'PENDING', 'QUOTED', 'PICKED_UP', 'DELIVERING') THEN
    v_eta_at     := now() + make_interval(mins => NEW.eta_minutes);
    v_late_limit := o.scheduled_at + make_interval(mins => d.late_tolerance_min);
    IF v_eta_at > v_late_limit THEN
      PERFORM geo_emit_event(o.id, NEW.driver_id, 'ETA_DELAY', NEW.next_stop_index,
        NEW.current_latitude, NEW.current_longitude, NEW.distance_to_next_stop_m, NEW.eta_minutes,
        'Atraso previsto',
        format('Pedido %s deve atrasar: previsao de chegada em ~%s min (%s), %s min depois do agendado (%s).',
               COALESCE(o.lalamove_id, o.id::text), NEW.eta_minutes,
               to_char(v_eta_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI'),
               round(EXTRACT(EPOCH FROM (v_eta_at - o.scheduled_at)) / 60)::text,
               to_char(o.scheduled_at AT TIME ZONE 'America/Sao_Paulo', 'DD/MM HH24:MI')),
        true,
        v_meta || jsonb_build_object(
          'scheduled_at', o.scheduled_at,
          'eta_at', v_eta_at,
          'late_minutes', round(EXTRACT(EPOCH FROM (v_eta_at - o.scheduled_at)) / 60),
          'late_tolerance_min', d.late_tolerance_min));
    END IF;
  END IF;

  -- ---------------- COLETA (next_stop_index = 0) ----------------
  IF NEW.next_stop_index = 0 AND v_status IN ('ON_GOING','MATCHED','ASSIGNING_DRIVER','PENDING','QUOTED') THEN
    IF v_dist <= v_radius OR (NEW.eta_minutes IS NOT NULL AND NEW.eta_minutes <= v_eta_min) THEN
      PERFORM geo_emit_event(o.id, NEW.driver_id, 'DRIVER_APPROACHING_PICKUP', 0,
        NEW.current_latitude, NEW.current_longitude, NEW.distance_to_next_stop_m, NEW.eta_minutes,
        'Motorista se aproximando da coleta',
        format('%s (%s) chega em ~%s min para retirar o pedido %s.', v_driver_name, COALESCE(o.driver_plate,'-'),
               COALESCE(NEW.eta_minutes::text, GREATEST(1, round(v_dist/400))::text), COALESCE(o.lalamove_id, o.id::text)),
        true, v_meta);
    END IF;
    IF NEW.near_stop_cycles >= 2 THEN
      PERFORM geo_emit_event(o.id, NEW.driver_id, 'DRIVER_ARRIVED_PICKUP', 0,
        NEW.current_latitude, NEW.current_longitude, NEW.distance_to_next_stop_m, NEW.eta_minutes,
        'Motorista chegou na coleta',
        format('%s (%s) chegou ao local de coleta do pedido %s.', v_driver_name, COALESCE(o.driver_plate,'-'), COALESCE(o.lalamove_id, o.id::text)),
        true, v_meta || '{"always_send":true}'::jsonb);
    END IF;
  END IF;

  -- ---------------- ENTREGA (ultima parada) ----------------
  IF NEW.next_stop_index >= 1 AND NEW.next_stop_index = v_last_index AND v_status IN ('PICKED_UP','ON_GOING','DELIVERING') THEN
    IF v_dist <= v_radius OR (NEW.eta_minutes IS NOT NULL AND NEW.eta_minutes <= v_eta_min) THEN
      PERFORM geo_emit_event(o.id, NEW.driver_id, 'DRIVER_APPROACHING_DELIVERY', NEW.next_stop_index,
        NEW.current_latitude, NEW.current_longitude, NEW.distance_to_next_stop_m, NEW.eta_minutes,
        'Motorista se aproximando da entrega',
        format('%s (%s) chega em ~%s min com o pedido %s.', v_driver_name, COALESCE(o.driver_plate,'-'),
               COALESCE(NEW.eta_minutes::text, GREATEST(1, round(v_dist/400))::text), COALESCE(o.lalamove_id, o.id::text)),
        v_notify_del, v_meta);
    END IF;
    IF NEW.near_stop_cycles >= 2 THEN
      PERFORM geo_emit_event(o.id, NEW.driver_id, 'DRIVER_ARRIVED_DELIVERY', NEW.next_stop_index,
        NEW.current_latitude, NEW.current_longitude, NEW.distance_to_next_stop_m, NEW.eta_minutes,
        'Motorista chegou na entrega',
        format('%s (%s) chegou ao local de entrega do pedido %s.', v_driver_name, COALESCE(o.driver_plate,'-'), COALESCE(o.lalamove_id, o.id::text)),
        v_notify_del, v_meta || '{"always_send":true}'::jsonb);
    END IF;
  END IF;

  -- ---------------- AVANCO DE PARADA (etapa 46) ----------------
  -- Nada mais no repositorio escrevia `next_stop_index`: a coluna nascia em 0
  -- (`geo_foundation.sql:241`) e ficava em 0 para sempre. Como o bloco de ENTREGA acima
  -- exige `next_stop_index >= 1`, ele nunca executava — nenhum pedido recebia alerta de
  -- aproximacao/chegada na entrega. Este bloco fecha isso.
  --
  -- Regra (plano, etapa 46): chegou ao raio de chegada por 2 ciclos consecutivos
  -- (`near_stop_cycles >= 2`) OU o status Lalamove virou PICKED_UP -> avanca uma parada e
  -- marca `arrived_at` na parada que ficou para tras. Antes de avancar, o codigo so
  -- emitia DRIVER_ARRIVED_*; agora a parada tambem e quitada.
  --
  -- Ordem importa: o avanco roda no FIM, depois de todos os eventos, para que stop_index
  -- dos eventos emitidos seja o da parada que estava sendo perseguida neste ciclo.
  IF NEW.next_stop_index < v_last_index
     AND v_status IN ('ON_GOING','MATCHED','ASSIGNING_DRIVER','PENDING','QUOTED','PICKED_UP','DELIVERING')
     AND (NEW.near_stop_cycles >= 2 OR v_status = 'PICKED_UP') THEN

    UPDATE lalamove_stops SET arrived_at = COALESCE(arrived_at, now())
     WHERE order_id = NEW.order_id AND stop_index = NEW.next_stop_index;

    NEW.next_stop_index  := NEW.next_stop_index + 1;
    NEW.near_stop_cycles := 0;   -- zera, senao o contador herdado dispararia
                                 -- DRIVER_ARRIVED_DELIVERY no ciclo seguinte

    -- as metricas precisam apontar para a NOVA parada, nao para a que acabou de ser deixada
    SELECT latitude, longitude INTO v_stop_lat, v_stop_lng
      FROM lalamove_stops WHERE order_id = NEW.order_id AND stop_index = NEW.next_stop_index LIMIT 1;
    IF v_stop_lat IS NULL THEN
      IF NEW.next_stop_index = 0 THEN
        v_stop_lat := o.pickup_latitude;   v_stop_lng := o.pickup_longitude;
      ELSE
        v_stop_lat := o.delivery_latitude; v_stop_lng := o.delivery_longitude;
      END IF;
    END IF;

    IF v_stop_lat IS NOT NULL AND v_stop_lng IS NOT NULL THEN
      NEW.distance_to_next_stop_m := round(
        geo_haversine_m(NEW.current_latitude, NEW.current_longitude, v_stop_lat, v_stop_lng)::numeric, 1);
    ELSE
      NEW.distance_to_next_stop_m := NULL;
    END IF;
  END IF;

  RETURN NEW;
END; $$;

-- end_order_tracking <- 20261208140100_tracking_status_normalizacao.sql
CREATE OR REPLACE FUNCTION public.end_order_tracking(
  p_order_id uuid,
  p_reason text DEFAULT 'order_closed'
)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_ended integer := 0;
  v_cancelled integer := 0;
BEGIN
  IF p_order_id IS NULL THEN RETURN 0; END IF;

  UPDATE active_tracking
     SET tracking_status = 'ENDED',
         tracking_ended_at = COALESCE(tracking_ended_at, now()),
         last_updated = now()
   WHERE order_id = p_order_id
     AND COALESCE(tracking_status, 'ACTIVE') <> 'ENDED';
  GET DIAGNOSTICS v_ended = ROW_COUNT;

  -- Eventos que ficaram esperando a janela de horario nunca devem sair depois
  -- que o pedido acabou.
  UPDATE order_geo_events
     SET notification_status = 'skipped'
   WHERE order_id = p_order_id
     AND notification_status = 'deferred';
  GET DIAGNOSTICS v_cancelled = ROW_COUNT;

  IF v_ended > 0 OR v_cancelled > 0 THEN
    RAISE LOG 'end_order_tracking(%): % tracking(s) encerrado(s), % evento(s) cancelado(s) [%]',
      p_order_id, v_ended, v_cancelled, p_reason;
  END IF;
  RETURN v_ended;
END; $$;

-- check_login_lockout_v2 <- 20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql
CREATE OR REPLACE FUNCTION public.check_login_lockout_v2(
  p_email text,
  p_ip_address inet DEFAULT NULL
)
RETURNS TABLE(
  is_locked boolean,
  remaining_seconds integer,
  attempt_count integer,
  is_ip_blocked boolean,
  block_reason text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record login_attempts%ROWTYPE;
  v_ip_blocked blocked_ips%ROWTYPE;
  v_ip_attempts integer;
BEGIN
  -- Verificar se IP está bloqueado permanentemente ou temporariamente
  IF p_ip_address IS NOT NULL THEN
    SELECT * INTO v_ip_blocked
    FROM blocked_ips
    WHERE ip_address = p_ip_address
      AND (is_permanent = true OR expires_at > now());
    
    IF v_ip_blocked IS NOT NULL THEN
      RETURN QUERY SELECT 
        true,
        CASE WHEN v_ip_blocked.is_permanent THEN 86400 
             ELSE EXTRACT(EPOCH FROM (v_ip_blocked.expires_at - now()))::integer 
        END,
        0,
        true,
        v_ip_blocked.reason;
      RETURN;
    END IF;
    
    -- Verificar rate limit por IP (máximo 20 tentativas em 1 hora)
    SELECT COUNT(*) INTO v_ip_attempts
    FROM login_attempts
    WHERE ip_address = p_ip_address
      AND last_attempt_at > now() - interval '1 hour';
    
    IF v_ip_attempts >= 20 THEN
      -- Bloquear IP temporariamente
      INSERT INTO blocked_ips (ip_address, reason, expires_at)
      VALUES (p_ip_address, 'Excesso de tentativas de login', now() + interval '1 hour')
      ON CONFLICT (ip_address) DO UPDATE SET
        expires_at = now() + interval '1 hour',
        attempts_count = blocked_ips.attempts_count + 1;
      
      RETURN QUERY SELECT true, 3600, v_ip_attempts, true, 'IP bloqueado por excesso de tentativas'::text;
      RETURN;
    END IF;
  END IF;

  -- Verificar lockout por email
  SELECT * INTO v_record
  FROM login_attempts
  WHERE email = lower(p_email)
  ORDER BY last_attempt_at DESC
  LIMIT 1;

  IF v_record IS NULL THEN
    RETURN QUERY SELECT false, 0, 0, false, NULL::text;
    RETURN;
  END IF;

  -- Reset se primeira tentativa foi há mais de 24 horas
  IF v_record.first_attempt_at < now() - interval '24 hours' THEN
    DELETE FROM login_attempts WHERE email = lower(p_email);
    RETURN QUERY SELECT false, 0, 0, false, NULL::text;
    RETURN;
  END IF;

  -- Verificar se está bloqueado
  IF v_record.locked_until IS NOT NULL AND v_record.locked_until > now() THEN
    RETURN QUERY SELECT 
      true,
      EXTRACT(EPOCH FROM (v_record.locked_until - now()))::integer,
      v_record.attempt_count,
      false,
      v_record.block_reason;
    RETURN;
  END IF;

  RETURN QUERY SELECT false, 0, v_record.attempt_count, false, NULL::text;
END;
$$;

-- record_failed_login_v2 <- 20260109204414_4f9e55d1-a4a0-41ad-b2c3-e7bc13f39347.sql
CREATE OR REPLACE FUNCTION public.record_failed_login_v2(
  p_email text,
  p_ip_address inet DEFAULT NULL,
  p_user_agent text DEFAULT NULL
)
RETURNS TABLE(
  is_locked boolean,
  lockout_seconds integer,
  attempt_count integer,
  is_suspicious boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_record login_attempts%ROWTYPE;
  v_new_count integer;
  v_lockout_duration interval;
  v_is_suspicious boolean := false;
  v_block_reason text;
BEGIN
  -- Verificar padrões suspeitos: mesmo IP tentando múltiplos emails
  IF p_ip_address IS NOT NULL THEN
    SELECT COUNT(DISTINCT email) > 5 INTO v_is_suspicious
    FROM login_attempts
    WHERE ip_address = p_ip_address
      AND last_attempt_at > now() - interval '10 minutes';
  END IF;

  SELECT * INTO v_record
  FROM login_attempts
  WHERE email = lower(p_email)
  ORDER BY last_attempt_at DESC
  LIMIT 1;

  -- Reset se primeira tentativa foi há mais de 24 horas
  IF v_record IS NOT NULL AND v_record.first_attempt_at < now() - interval '24 hours' THEN
    DELETE FROM login_attempts WHERE email = lower(p_email);
    v_record := NULL;
  END IF;

  IF v_record IS NULL THEN
    INSERT INTO login_attempts (email, ip_address, attempt_count, user_agent, is_suspicious)
    VALUES (lower(p_email), p_ip_address, 1, p_user_agent, v_is_suspicious);
    
    RETURN QUERY SELECT false, 0, 1, v_is_suspicious;
    RETURN;
  END IF;

  v_new_count := v_record.attempt_count + 1;

  -- Rate limiting RIGOROSO:
  -- 3 tentativas: 1 minuto
  -- 4 tentativas: 5 minutos
  -- 5 tentativas: 15 minutos
  -- 6 tentativas: 30 minutos
  -- 7 tentativas: 1 hora
  -- 8+ tentativas: 2 horas
  IF v_new_count >= 3 THEN
    CASE 
      WHEN v_new_count = 3 THEN 
        v_lockout_duration := interval '1 minute';
        v_block_reason := 'Múltiplas tentativas incorretas';
      WHEN v_new_count = 4 THEN 
        v_lockout_duration := interval '5 minutes';
        v_block_reason := 'Tentativas persistentes';
      WHEN v_new_count = 5 THEN 
        v_lockout_duration := interval '15 minutes';
        v_block_reason := 'Possível ataque de força bruta';
      WHEN v_new_count = 6 THEN 
        v_lockout_duration := interval '30 minutes';
        v_block_reason := 'Ataque de força bruta detectado';
      WHEN v_new_count = 7 THEN 
        v_lockout_duration := interval '1 hour';
        v_block_reason := 'Ataque persistente';
      ELSE 
        v_lockout_duration := interval '2 hours';
        v_block_reason := 'Conta sob ataque - bloqueio estendido';
    END CASE;
    
    -- Se suspeito, dobrar tempo de lockout
    IF v_is_suspicious OR v_record.is_suspicious THEN
      v_lockout_duration := v_lockout_duration * 2;
      v_block_reason := v_block_reason || ' (atividade suspeita)';
    END IF;
    
    UPDATE login_attempts
    SET 
      attempt_count = v_new_count,
      last_attempt_at = now(),
      locked_until = now() + v_lockout_duration,
      ip_address = COALESCE(p_ip_address, login_attempts.ip_address),
      user_agent = COALESCE(p_user_agent, login_attempts.user_agent),
      is_suspicious = v_is_suspicious OR login_attempts.is_suspicious,
      block_reason = v_block_reason
    WHERE id = v_record.id;
    
    RETURN QUERY SELECT 
      true, 
      EXTRACT(EPOCH FROM v_lockout_duration)::integer,
      v_new_count,
      v_is_suspicious OR v_record.is_suspicious;
    RETURN;
  END IF;

  UPDATE login_attempts
  SET 
    attempt_count = v_new_count,
    last_attempt_at = now(),
    ip_address = COALESCE(p_ip_address, login_attempts.ip_address),
    user_agent = COALESCE(p_user_agent, login_attempts.user_agent),
    is_suspicious = v_is_suspicious OR login_attempts.is_suspicious
  WHERE id = v_record.id;

  RETURN QUERY SELECT false, 0, v_new_count, v_is_suspicious;
END;
$$;

-- clear_login_attempts <- 20251231132341_0338fc6c-b0df-47d7-8654-d5a5f4795c13.sql
CREATE OR REPLACE FUNCTION public.clear_login_attempts(p_email text)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  DELETE FROM login_attempts WHERE email = lower(p_email);
END;
$$;

-- entregar_webhook_status_job <- 20261219140000_webhook_status_de_job.sql
CREATE OR REPLACE FUNCTION public.entregar_webhook_status_job()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_url       text;
  v_chave     text;
  v_origem    text;
  v_permitido boolean;
  v_corpo     jsonb;
BEGIN
  v_url := NULLIF(btrim(COALESCE(NEW.metadata ->> 'webhook_url', '')), '');

  IF v_url IS NOT NULL THEN
    v_permitido := NEW.created_by IS NULL
      OR public.has_role(NEW.created_by, 'admin'::public.app_role);

    -- Destino e escolhido pelo solicitante: fora do admin, so http(s) publico.
    IF v_permitido
       AND (v_url !~* '^https?://'
            OR v_url ~* '^https?://(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2[0-9]|3[01])\.)')
    THEN
      v_permitido := false;
    END IF;

    IF v_permitido THEN
      v_origem := 'job_metadata';
    ELSE
      RAISE WARNING
        'entregar_webhook_status_job: webhook_url do job % recusada (destino nao permitido para quem enfileirou); usando o destino de alert_configurations',
        NEW.id;
      v_url := NULL;
    END IF;
  END IF;

  IF v_url IS NULL THEN
    SELECT NULLIF(btrim(COALESCE(ac.n8n_webhook_url, '')), '')
      INTO v_url
      FROM public.alert_configurations ac
     WHERE ac.alert_type::text = 'OPERATOR_ATTENTION'
       AND ac.channel::text = 'n8n'
       AND ac.is_enabled
     LIMIT 1;
    IF v_url IS NOT NULL THEN
      v_origem := 'alert_configurations';
    END IF;
  END IF;

  -- Sem destino configurado: o alerta interno (passo 2) ja cobre o operador.
  IF v_url IS NULL THEN
    RETURN NEW;
  END IF;

  SELECT decrypted_secret INTO v_chave
    FROM vault.decrypted_secrets WHERE name = 'dispatcher_key' LIMIT 1;

  v_corpo := jsonb_build_object(
    'event',          'job.status_changed',
    'jobId',          NEW.id,
    'type',           NEW.type,
    'status',         NEW.status,
    'attempts',       NEW.attempts,
    'maxAttempts',    NEW.max_attempts,
    'priority',       NEW.priority,
    'errorMessage',   NEW.error_message,
    -- payload do job pode conter telefone/documento: vai so o tamanho.
    'payloadTamanho', octet_length(NEW.payload::text),
    'finishedAt',     COALESCE(NEW.completed_at, NEW.updated_at)
  );

  PERFORM net.http_post(
    url := v_url,
    headers := jsonb_strip_nulls(jsonb_build_object(
      'Content-Type', 'application/json',
      'X-Lalamove-Evento', 'job.status_changed',
      'X-Lalamove-Origem', v_origem,
      'Authorization', CASE WHEN v_chave IS NOT NULL THEN 'Bearer ' || v_chave END
    )),
    body := v_corpo,
    timeout_milliseconds := 10000
  );

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.entregar_webhook_status_job() IS
  'DT-12 (item 719): entrega HTTP do desfecho de job. Destino = job_queue.metadata.webhook_url (admin ou service_role) ou alert_configurations.n8n_webhook_url do alerta OPERATOR_ATTENTION.';

-- ----------------------------------------------------------------------------
-- 2. Alerta interno do desfecho. Trigger function: sem superficie REST.
-- ----------------------------------------------------------------------------
-- O valor novo do enum tem de estar commitado antes de ser usado numa funcao
-- que o dispara no mesmo arquivo (o harness carrega tudo num unico psql).
-- ALTER TYPE ... ADD VALUE roda aqui porque o Postgres 12+ aceita em bloco;
-- o CREATE OR REPLACE vem depois, no bloco seguinte.
DO $enum$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_enum e JOIN pg_type t ON t.oid = e.enumtypid
                  WHERE t.typname = 'alert_type' AND e.enumlabel = 'OPERATOR_ATTENTION') THEN
    ALTER TYPE public.alert_type ADD VALUE 'OPERATOR_ATTENTION';
  END IF;
END $enum$;

CREATE OR REPLACE FUNCTION public.registrar_alerta_status_job()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_severidade text;
  v_contagem   integer;
BEGIN
  IF NEW.status = 'COMPLETED' THEN
    -- Conclusao nao exige acao do operador: so o webhook externo recebe.
    RETURN NEW;
  END IF;

  -- public.alerts.severity e text no banco de producao, apesar do tipo
  -- alert_severity existir no schema: usar text evita depender do enum nas
  -- demais bases e nao muda o valor gravado.
  IF NEW.attempts >= NEW.max_attempts THEN
    v_severidade := 'WARNING';
  ELSE
    v_severidade := 'INFO';
  END IF;

  -- Um alerta por job: a retentativa seguinte reaproveita a mesma linha em vez
  -- de encher a tela a cada tentativa. Alerts e append-only (sem unique), entao
  -- procura antes de inserir.
  SELECT count(*) INTO v_contagem
    FROM public.alerts a
   WHERE a.type = 'OPERATOR_ATTENTION'::public.alert_type
     AND a.metadata ->> 'subtype' = 'JOB_STATUS_FAILED'
     AND a.metadata ->> 'job_id' = NEW.id::text;

  IF v_contagem = 0 THEN
    INSERT INTO public.alerts (type, severity, title, message, metadata)
    VALUES (
    'OPERATOR_ATTENTION',
    v_severidade,
    format('Job %s falhou (%s)', NEW.type, NEW.status),
    format(
      'Job %s terminou sem sucesso apos %s de %s tentativas. Causa: %s',
      NEW.id,
      NEW.attempts,
      NEW.max_attempts,
      COALESCE(NULLIF(btrim(NEW.error_message), ''), 'sem mensagem do worker')
    ),
    jsonb_build_object(
      'subtype',      'JOB_STATUS_FAILED',
      'job_id',       NEW.id,
      'job_type',     NEW.type,
      'attempts',     NEW.attempts,
      'max_attempts', NEW.max_attempts,
      'status',       NEW.status
    )
  );
  ELSE
  UPDATE public.alerts
     SET severity    = v_severidade,
         message     = format(
           'Job %s terminou sem sucesso apos %s de %s tentativas. Causa: %s',
           NEW.id, NEW.attempts, NEW.max_attempts,
           COALESCE(NULLIF(btrim(NEW.error_message), ''), 'sem mensagem do worker')
         ),
         metadata    = metadata
                       || jsonb_build_object('attempts', NEW.attempts, 'status', NEW.status),
         is_read     = false,
         is_dismissed = false,
         created_at  = now()
   WHERE type = 'OPERATOR_ATTENTION'::public.alert_type
     AND metadata ->> 'subtype' = 'JOB_STATUS_FAILED'
     AND metadata ->> 'job_id' = NEW.id::text;
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.registrar_alerta_status_job() IS
  'DT-12 (item 719): cria/atualiza um alerta OPERATOR_ATTENTION por job que terminou em FAILED.';

-- ----------------------------------------------------------------------------
-- 3. Gatilhos. AFTER UPDATE OF status para nao disparar em mudanca de
--    tentativa/tentativa de retry (status PENDING -> PENDING).
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_job_queue_webhook_status ON public.job_queue;
CREATE TRIGGER trg_job_queue_webhook_status
  AFTER UPDATE OF status ON public.job_queue
  FOR EACH ROW
  WHEN (NEW.status IN ('COMPLETED', 'FAILED') AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.entregar_webhook_status_job();

DROP TRIGGER IF EXISTS trg_job_queue_alerta_status ON public.job_queue;
CREATE TRIGGER trg_job_queue_alerta_status
  AFTER UPDATE OF status ON public.job_queue
  FOR EACH ROW
  WHEN (NEW.status = 'FAILED' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.registrar_alerta_status_job();

-- ----------------------------------------------------------------------------
-- 4. Privilegios: trigger function nao e chamavel por REST, mas o default da
--    Supabase concede EXECUTE a anon; revogar mantem o padrao do repo (guard
--    check-migrations-least-privilege).
-- ----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.entregar_webhook_status_job() TO service_role;
GRANT EXECUTE ON FUNCTION public.registrar_alerta_status_job() TO service_role;

-- registrar_alerta_status_job <- 20261219140000_webhook_status_de_job.sql
CREATE OR REPLACE FUNCTION public.registrar_alerta_status_job()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $function$
DECLARE
  v_severidade text;
  v_contagem   integer;
BEGIN
  IF NEW.status = 'COMPLETED' THEN
    -- Conclusao nao exige acao do operador: so o webhook externo recebe.
    RETURN NEW;
  END IF;

  -- public.alerts.severity e text no banco de producao, apesar do tipo
  -- alert_severity existir no schema: usar text evita depender do enum nas
  -- demais bases e nao muda o valor gravado.
  IF NEW.attempts >= NEW.max_attempts THEN
    v_severidade := 'WARNING';
  ELSE
    v_severidade := 'INFO';
  END IF;

  -- Um alerta por job: a retentativa seguinte reaproveita a mesma linha em vez
  -- de encher a tela a cada tentativa. Alerts e append-only (sem unique), entao
  -- procura antes de inserir.
  SELECT count(*) INTO v_contagem
    FROM public.alerts a
   WHERE a.type = 'OPERATOR_ATTENTION'::public.alert_type
     AND a.metadata ->> 'subtype' = 'JOB_STATUS_FAILED'
     AND a.metadata ->> 'job_id' = NEW.id::text;

  IF v_contagem = 0 THEN
    INSERT INTO public.alerts (type, severity, title, message, metadata)
    VALUES (
    'OPERATOR_ATTENTION',
    v_severidade,
    format('Job %s falhou (%s)', NEW.type, NEW.status),
    format(
      'Job %s terminou sem sucesso apos %s de %s tentativas. Causa: %s',
      NEW.id,
      NEW.attempts,
      NEW.max_attempts,
      COALESCE(NULLIF(btrim(NEW.error_message), ''), 'sem mensagem do worker')
    ),
    jsonb_build_object(
      'subtype',      'JOB_STATUS_FAILED',
      'job_id',       NEW.id,
      'job_type',     NEW.type,
      'attempts',     NEW.attempts,
      'max_attempts', NEW.max_attempts,
      'status',       NEW.status
    )
  );
  ELSE
  UPDATE public.alerts
     SET severity    = v_severidade,
         message     = format(
           'Job %s terminou sem sucesso apos %s de %s tentativas. Causa: %s',
           NEW.id, NEW.attempts, NEW.max_attempts,
           COALESCE(NULLIF(btrim(NEW.error_message), ''), 'sem mensagem do worker')
         ),
         metadata    = metadata
                       || jsonb_build_object('attempts', NEW.attempts, 'status', NEW.status),
         is_read     = false,
         is_dismissed = false,
         created_at  = now()
   WHERE type = 'OPERATOR_ATTENTION'::public.alert_type
     AND metadata ->> 'subtype' = 'JOB_STATUS_FAILED'
     AND metadata ->> 'job_id' = NEW.id::text;
  END IF;

  RETURN NEW;
END;
$function$;

COMMENT ON FUNCTION public.registrar_alerta_status_job() IS
  'DT-12 (item 719): cria/atualiza um alerta OPERATOR_ATTENTION por job que terminou em FAILED.';

-- ----------------------------------------------------------------------------
-- 3. Gatilhos. AFTER UPDATE OF status para nao disparar em mudanca de
--    tentativa/tentativa de retry (status PENDING -> PENDING).
-- ----------------------------------------------------------------------------
DROP TRIGGER IF EXISTS trg_job_queue_webhook_status ON public.job_queue;
CREATE TRIGGER trg_job_queue_webhook_status
  AFTER UPDATE OF status ON public.job_queue
  FOR EACH ROW
  WHEN (NEW.status IN ('COMPLETED', 'FAILED') AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.entregar_webhook_status_job();

DROP TRIGGER IF EXISTS trg_job_queue_alerta_status ON public.job_queue;
CREATE TRIGGER trg_job_queue_alerta_status
  AFTER UPDATE OF status ON public.job_queue
  FOR EACH ROW
  WHEN (NEW.status = 'FAILED' AND OLD.status IS DISTINCT FROM NEW.status)
  EXECUTE FUNCTION public.registrar_alerta_status_job();

-- ----------------------------------------------------------------------------
-- 4. Privilegios: trigger function nao e chamavel por REST, mas o default da
--    Supabase concede EXECUTE a anon; revogar mantem o padrao do repo (guard
--    check-migrations-least-privilege).
-- ----------------------------------------------------------------------------
GRANT EXECUTE ON FUNCTION public.entregar_webhook_status_job() TO service_role;
GRANT EXECUTE ON FUNCTION public.registrar_alerta_status_job() TO service_role;

-- privilegios de retry_job (REVOKE/GRANT reais da migration)
REVOKE ALL ON FUNCTION public.retry_job(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.retry_job(uuid) TO authenticated, service_role;

-- privilegios de add_job/enfileirar_job (REVOKE/GRANT reais da migration)
REVOKE ALL ON FUNCTION public.add_job(text, jsonb, integer, integer, text, jsonb, timestamptz) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) TO authenticated;
GRANT EXECUTE ON FUNCTION public.enfileirar_job(text, jsonb, integer, integer, timestamptz, jsonb) TO service_role;

