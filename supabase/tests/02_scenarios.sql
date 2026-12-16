-- Cenarios de validacao do trigger geo_evaluate_tracking (etapas 46, 50 e 52).
-- Rodado por supabase/tests/run.sh em um Postgres descartavel.
-- Cada bloco levanta excecao se a assercao falhar (ON_ERROR_STOP aborta tudo).

\set ON_ERROR_STOP on
-- client_min_messages=notice: cada assercao imprime 'ok: ...' para servir de evidencia
SET client_min_messages = notice;

-- Trigger real, conforme 20261122130100_geo_foundation.sql:529-533
DROP TRIGGER IF EXISTS trg_active_tracking_geo ON public.active_tracking;
CREATE TRIGGER trg_active_tracking_geo
  BEFORE INSERT OR UPDATE OF current_latitude, current_longitude, eta_minutes, next_stop_index
  ON public.active_tracking
  FOR EACH ROW EXECUTE FUNCTION public.geo_evaluate_tracking();

CREATE OR REPLACE FUNCTION public.assert_true(p_ok boolean, p_msg text) RETURNS void
LANGUAGE plpgsql AS $$
BEGIN
  IF p_ok IS NOT TRUE THEN
    RAISE EXCEPTION 'FALHOU: %', p_msg;
  END IF;
  RAISE NOTICE 'ok: %', p_msg;
END; $$;

-- ===========================================================================
-- Cenario 1 — ETA_DELAY (etapa 50)
-- scheduled_at 60 min atras + eta_minutes 30 => chegada prevista 30 min no futuro,
-- 90 min depois do agendado, acima da tolerancia de 15 => 1 alerta ETA_DELAY.
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '11111111-0000-4000-8000-000000000001';
  v_drv   uuid := '21111111-0000-4000-8000-000000000001';
  v_n     integer;
  v_late  numeric;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      scheduled_at, driver_name, driver_plate)
  VALUES (v_order, 'LM-ETA-1', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288,
      now() - interval '60 minutes', 'Motorista ETA', 'ETA1A23');
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude, contact_name, contact_phone)
  VALUES (v_order, 0, -25.4295963, -49.2712724, 'Fornecedor', '+5541999990001'),
         (v_order, 1, -25.4433, -49.2288, 'Cliente', '+5541999990002');

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, v_drv, -25.4300, -49.2700, 30, 'ACTIVE');

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'ETA_DELAY';
  PERFORM public.assert_true(v_n = 1, 'cenario 1: 1 evento ETA_DELAY emitido');

  SELECT (payload->>'late_minutes')::numeric INTO v_late FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'ETA_DELAY';
  PERFORM public.assert_true(v_late = 90, 'cenario 1: late_minutes = 90 (recebido '||coalesce(v_late::text,'null')||')');

  -- 2o UPDATE no mesmo pedido: UNIQUE(order_id,event_type,stop_index) mantem 1
  UPDATE active_tracking SET current_latitude = -25.4301 WHERE order_id = v_order;
  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'ETA_DELAY';
  PERFORM public.assert_true(v_n = 1, 'cenario 1: ETA_DELAY idempotente no 2o UPDATE');
END $$;

-- ===========================================================================
-- Cenario 2 — pedido no prazo nao gera ETA_DELAY
-- scheduled_at +30 min, eta_minutes 10 => chegada 20 min antes => sem evento.
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '22222222-0000-4000-8000-000000000002';
  v_n integer;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude, scheduled_at)
  VALUES (v_order, 'LM-ETA-2', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288, now() + interval '30 minutes');
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 0, -25.4295963, -49.2712724), (v_order, 1, -25.4433, -49.2288);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '22222222-1111-4000-8000-000000000002', -25.4300, -49.2700, 10, 'ACTIVE');

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'ETA_DELAY';
  PERFORM public.assert_true(v_n = 0, 'cenario 2: pedido no prazo nao gera ETA_DELAY');
END $$;

-- ===========================================================================
-- Cenario 3 — sem scheduled_at nao levanta excecao nem emite
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '33333333-0000-4000-8000-000000000003';
  v_n integer;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude, scheduled_at)
  VALUES (v_order, 'LM-ETA-3', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288, NULL);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 0, -25.4295963, -49.2712724), (v_order, 1, -25.4433, -49.2288);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '33333333-1111-4000-8000-000000000003', -25.4300, -49.2700, 45, 'ACTIVE');

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'ETA_DELAY';
  PERFORM public.assert_true(v_n = 0, 'cenario 3: sem scheduled_at nao emite ETA_DELAY');
END $$;

-- ===========================================================================
-- Cenario 4 — AVANCO DE PARADA (etapa 46)
-- Motorista estacionado na coleta por 2 ciclos (near_stop_cycles >= 2):
-- next_stop_index passa de 0 para 1, arrived_at da parada 0 preenchido,
-- near_stop_cycles zerado e distance_to_next_stop_m recalculado para a entrega.
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '44444444-0000-4000-8000-000000000004';
  v_idx   integer;
  v_cyc   integer;
  v_arr   timestamptz;
  v_dist  numeric;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude)
  VALUES (v_order, 'LM-STOP-4', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 0, -25.4295963, -49.2712724), (v_order, 1, -25.4433, -49.2288);

  -- em cima da coleta: distance_to_next_stop_m ~0 <= arrived_radius_m (100)
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '44444444-1111-4000-8000-000000000004', -25.4295963, -49.2712724, 20, 'ACTIVE');

  SELECT next_stop_index, near_stop_cycles INTO v_idx, v_cyc
    FROM active_tracking WHERE order_id = v_order;
  PERFORM public.assert_true(v_idx = 0, 'cenario 4: INSERT nao avanca a parada (idx='||v_idx||')');
  PERFORM public.assert_true(v_cyc = 1, 'cenario 4: 1o ciclo conta near_stop_cycles=1 (recebido '||v_cyc||')');

  -- 2o ciclo: desloca 10 m (muda lat, dispara o trigger) mas continua dentro do raio
  UPDATE active_tracking SET current_latitude = -25.4296900 WHERE order_id = v_order;

  SELECT next_stop_index, near_stop_cycles, distance_to_next_stop_m
    INTO v_idx, v_cyc, v_dist FROM active_tracking WHERE order_id = v_order;
  PERFORM public.assert_true(v_idx = 1, 'cenario 4: 2o ciclo dentro do raio avanca next_stop_index para 1 (recebido '||v_idx||')');
  PERFORM public.assert_true(v_cyc = 0, 'cenario 4: near_stop_cycles zerado apos avancar (recebido '||v_cyc||')');
  PERFORM public.assert_true(v_dist > 1000, 'cenario 4: distance_to_next_stop_m recalculada para a entrega (recebido '||coalesce(v_dist::text,'null')||')');

  SELECT arrived_at INTO v_arr FROM lalamove_stops WHERE order_id = v_order AND stop_index = 0;
  PERFORM public.assert_true(v_arr IS NOT NULL, 'cenario 4: arrived_at da parada 0 preenchido');

  -- 3o ciclo: ja na entrega, nao avanca para fora do range
  UPDATE active_tracking SET current_latitude = -25.4297800 WHERE order_id = v_order;
  SELECT next_stop_index INTO v_idx FROM active_tracking WHERE order_id = v_order;
  PERFORM public.assert_true(v_idx = 1, 'cenario 4: nao avanca alem da ultima parada (recebido '||v_idx||')');
END $$;

-- ===========================================================================
-- Cenario 5 — PICKED_UP avanca imediatamente, sem esperar 2 ciclos
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '55555555-0000-4000-8000-000000000005';
  v_idx integer;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude)
  VALUES (v_order, 'LM-STOP-5', 'PICKED_UP', 'PICKED_UP',
      -25.4295963, -49.2712724, -25.4433, -49.2288);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 0, -25.4295963, -49.2712724), (v_order, 1, -25.4433, -49.2288);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '55555555-1111-4000-8000-000000000005', -25.4400, -49.2600, 15, 'ACTIVE');

  SELECT next_stop_index INTO v_idx FROM active_tracking WHERE order_id = v_order;
  PERFORM public.assert_true(v_idx = 1, 'cenario 5: PICKED_UP avanca a parada no 1o ciclo (recebido '||v_idx||')');
END $$;

-- ===========================================================================
-- Cenario 6 — tracking nao-ACTIVE nao avalia nada
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '66666666-0000-4000-8000-000000000006';
  v_n integer;
  v_idx integer;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      scheduled_at)
  VALUES (v_order, 'LM-END-6', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288, now() - interval '90 minutes');
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 0, -25.4295963, -49.2712724), (v_order, 1, -25.4433, -49.2288);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '66666666-1111-4000-8000-000000000006', -25.4295963, -49.2712724, 40, 'ENDED');

  SELECT count(*) INTO v_n FROM order_geo_events WHERE order_id = v_order;
  SELECT next_stop_index INTO v_idx FROM active_tracking WHERE order_id = v_order;
  PERFORM public.assert_true(v_n = 0, 'cenario 6: tracking ENDED nao emite evento');
  PERFORM public.assert_true(v_idx = 0, 'cenario 6: tracking ENDED nao avanca parada');
END $$;

-- ===========================================================================
-- Cenario 7 — etapa 44 nao duplica job: o trigger nao cria route_plan
-- ===========================================================================
DO $$
DECLARE
  v_n integer;
BEGIN
  SELECT count(*) INTO v_n FROM job_queue WHERE type = 'route_plan';
  PERFORM public.assert_true(v_n = 0, 'cenario 7: trigger nao enfileira route_plan (quem faz e o cron refresh_geo_jobs)');
END $$;

-- ===========================================================================
-- Cenario 8 — fixture de trajeto (etapa 52): 40 pontos dentro do raio de rota
-- Consome supabase/tests/fixtures/route_curitiba.json ponto a ponto, com
-- expected_route = a propria rota, e exige is_on_route=true em todos.
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000007';
  v_route jsonb;
  v_pt    jsonb;
  v_off   integer;
  v_bad   integer := 0;
  v_total integer := 0;
  v_last_dist numeric;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  -- a fixture e carregada pelo run.sh em public.fixture_route_curitiba
  SELECT rota INTO v_route FROM public.fixture_route_curitiba WHERE true;
  PERFORM public.assert_true(v_route IS NOT NULL AND jsonb_array_length(v_route) = 40,
    'cenario 8: fixture com 40 pontos carregada');

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude)
  VALUES (v_order, 'LM-FIXTURE-52', 'ON_GOING', 'ON_GOING',
      (v_route->0->>'lat')::numeric, (v_route->0->>'lng')::numeric,
      (v_route->39->>'lat')::numeric, (v_route->39->>'lng')::numeric);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 0, (v_route->0->>'lat')::numeric, (v_route->0->>'lng')::numeric),
         (v_order, 1, (v_route->39->>'lat')::numeric, (v_route->39->>'lng')::numeric);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, expected_route)
  VALUES (v_order, '77777777-1111-4000-8000-000000000007',
      (v_route->0->>'lat')::numeric, (v_route->0->>'lng')::numeric,
      60, 'ACTIVE', v_route);

  SELECT off_route_threshold_m INTO v_off FROM geo_defaults WHERE id = true;

  FOR i IN 0 .. 39 LOOP
    v_pt := v_route->i;
    UPDATE active_tracking
       SET current_latitude  = (v_pt->>'lat')::numeric,
           current_longitude = (v_pt->>'lng')::numeric
     WHERE order_id = v_order;
    v_total := v_total + 1;
    IF (SELECT is_on_route FROM active_tracking WHERE order_id = v_order) IS NOT TRUE THEN
      v_bad := v_bad + 1;
    END IF;
  END LOOP;

  PERFORM public.assert_true(v_total = 40, 'cenario 8: 40 posicoes consumidas do trajeto');
  PERFORM public.assert_true(v_bad = 0, 'cenario 8: is_on_route=true em todos os 40 pontos (falhas='||v_bad||')');

  SELECT distance_to_next_stop_m INTO v_last_dist FROM active_tracking WHERE order_id = v_order;
  PERFORM public.assert_true(v_last_dist IS NOT NULL AND v_last_dist <= 100,
    'cenario 8: no ultimo ponto a distancia ate a entrega <= arrived_radius_m (recebido '||coalesce(v_last_dist::text,'null')||')');
END $$;

-- ===========================================================================
-- Cenario 9 — desvio real marca is_on_route=false e acumula off_route_cycles
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '88888888-0000-4000-8000-000000000008';
  v_route jsonb;
  v_on boolean;
  v_cyc integer;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  SELECT rota INTO v_route FROM public.fixture_route_curitiba WHERE true;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude)
  VALUES (v_order, 'LM-OFF-8', 'ON_GOING', 'ON_GOING',
      (v_route->0->>'lat')::numeric, (v_route->0->>'lng')::numeric,
      (v_route->39->>'lat')::numeric, (v_route->39->>'lng')::numeric);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 0, (v_route->0->>'lat')::numeric, (v_route->0->>'lng')::numeric),
         (v_order, 1, (v_route->39->>'lat')::numeric, (v_route->39->>'lng')::numeric);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, expected_route)
  VALUES (v_order, '88888888-1111-4000-8000-000000000008',
      (v_route->0->>'lat')::numeric, (v_route->0->>'lng')::numeric,
      60, 'ACTIVE', v_route);

  -- 500 m ao norte da rota: bem acima de off_route_threshold_m (50)
  UPDATE active_tracking SET current_latitude = -25.4250000, current_longitude = -49.2712724
   WHERE order_id = v_order;

  SELECT is_on_route, off_route_cycles INTO v_on, v_cyc FROM active_tracking WHERE order_id = v_order;
  PERFORM public.assert_true(v_on IS FALSE, 'cenario 9: desvio de 500 m marca is_on_route=false');
  PERFORM public.assert_true(v_cyc = 1, 'cenario 9: off_route_cycles acumula 1 (recebido '||v_cyc||')');
END $$;

-- ===========================================================================
-- Cenario 10 — volta para a rota zera off_route_cycles
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '88888888-0000-4000-8000-000000000008';
  v_route jsonb;
  v_cyc integer;
BEGIN
  SELECT rota INTO v_route FROM public.fixture_route_curitiba WHERE true;
  UPDATE active_tracking
     SET current_latitude = (v_route->2->>'lat')::numeric,
         current_longitude = (v_route->2->>'lng')::numeric
   WHERE order_id = v_order;

  SELECT off_route_cycles INTO v_cyc FROM active_tracking WHERE order_id = v_order;
  PERFORM public.assert_true(v_cyc = 0, 'cenario 10: voltar para a rota zera off_route_cycles (recebido '||v_cyc||')');
END $$;

-- ===========================================================================
-- Cenario 11 — alerta da ENTREGA carrega o destinatario da parada 1
-- O trigger monta `recipients` lendo contact_name/contact_phone de lalamove_stops
-- (geo_foundation.sql:482-485). Sem essas colunas preenchidas o alerta de
-- aproximacao/chegada da entrega vai sem `to` e o WhatsApp falha sem erro.
-- Antes da etapa 36 nenhuma edge function gravava esses campos: 100% NULL.
-- ===========================================================================
DO $$
DECLARE
  v_order uuid := '99999999-0000-4000-8000-000000000011';
  v_n integer;
  v_rec jsonb;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      scheduled_at, driver_name, driver_plate)
  VALUES (v_order, 'LM-DEST-11', 'PICKED_UP', 'PICKED_UP',
      -25.4295963, -49.2712724, -25.4433, -49.2288,
      now(), 'Motorista Dest', 'DST1B23');

  -- Parada 0 ja consumida (coleta concluida); a parada perseguida e a 1 (entrega).
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude, contact_name, contact_phone)
  VALUES (v_order, 0, -25.4295963, -49.2712724, 'Fornecedor', '+5541999990011'),
         (v_order, 1, -25.4433, -49.2288, 'Cliente Final', '+5541999990022');

  -- Motorista a ~130 m da parada 1 e pouco ETA: dispara DRIVER_APPROACHING_DELIVERY.
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index, distance_to_next_stop_m)
  VALUES (v_order, '21111111-0000-4000-8000-000000000011',
      -25.44220, -49.22880, 5, 'ACTIVE', 1, 130);

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  PERFORM public.assert_true(v_n = 1,
    'cenario 11: DRIVER_APPROACHING_DELIVERY emitido com next_stop_index=1 (recebido '||v_n||')');

  SELECT payload->'recipients'->0 INTO v_rec FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_DELIVERY' LIMIT 1;
  PERFORM public.assert_true(v_rec->>'role' = 'delivery_contact',
    'cenario 11: papel do destinatario = delivery_contact (recebido '||coalesce(v_rec->>'role','null')||')');
  PERFORM public.assert_true(v_rec->>'name' = 'Cliente Final',
    'cenario 11: nome do destinatario vem do contato da parada (recebido '||coalesce(v_rec->>'name','null')||')');
  PERFORM public.assert_true(v_rec->>'to' = '+5541999990022',
    'cenario 11: telefone do destinatario vem do contato da parada (recebido '||coalesce(v_rec->>'to','null')||')');
END $$;

-- ═══════════════════════════════════════════════════════════════════════════
-- Cenario 12: etapa 59 (D1) — resolucao do destinatario da COLETA.
-- Ordem: pickup_contact_phone -> supplier_contact (so com auto_notify_supplier)
-- -> lalamove_stops[0].contact_phone. Antes, supplier_contact entrava so no
-- `name`, entao pedido sem pickup_contact_phone e sem contato na parada montava
-- destinatario com nome e `to: null` (WhatsApp nunca saia).
-- ═══════════════════════════════════════════════════════════════════════════
DO $$ DECLARE
  v_order uuid := 'dddddddd-0000-4000-8000-000000000012';
  v_rec jsonb;
BEGIN

  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  -- Caso A: so supplier_contact, com auto_notify_supplier ligado.
  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      supplier_contact, auto_notify_supplier)
  VALUES (v_order, 'LM-DEST-12', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288, '+5541999990099', true);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index)
  VALUES (v_order, '33333333-0000-4000-8000-000000000012',
      -25.42960, -49.27127, 5, 'ACTIVE', 0);

  SELECT payload->'recipients'->0 INTO v_rec FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP' LIMIT 1;
  PERFORM public.assert_true(v_rec->>'to' = '+5541999990099',
    'cenario 12: supplier_contact vira destinatario quando auto_notify_supplier=true (recebido '||coalesce(v_rec->>'to','null')||')');

  -- Caso B: auto_notify_supplier desligado -> fornecedor NAO recebe.
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM active_tracking WHERE order_id = v_order;
  UPDATE lalamove_orders SET auto_notify_supplier = false WHERE id = v_order;
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index)
  VALUES (v_order, '33333333-0000-4000-8000-000000000012',
      -25.42960, -49.27127, 5, 'ACTIVE', 0);

  SELECT payload->'recipients'->0 INTO v_rec FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP' LIMIT 1;
  PERFORM public.assert_true((v_rec->>'to') IS NULL,
    'cenario 12: com auto_notify_supplier=false o fornecedor nao e usado (recebido '||coalesce(v_rec->>'to','null')||')');

  -- Caso C: pickup_contact_phone tem precedencia sobre supplier_contact.
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM active_tracking WHERE order_id = v_order;
  UPDATE lalamove_orders
     SET auto_notify_supplier = true, pickup_contact_phone = '+5541999990011'
   WHERE id = v_order;
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index)
  VALUES (v_order, '33333333-0000-4000-8000-000000000012',
      -25.42960, -49.27127, 5, 'ACTIVE', 0);

  SELECT payload->'recipients'->0 INTO v_rec FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP' LIMIT 1;
  PERFORM public.assert_true(v_rec->>'to' = '+5541999990011',
    'cenario 12: pickup_contact_phone tem precedencia (recebido '||coalesce(v_rec->>'to','null')||')');

  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;
END $$;

-- ===========================================================================
-- Cenario 13 — lockout de login (etapa 184)
-- Exercita as funcoes REAIS copiadas de 20260109204414 (check_login_lockout_v2,
-- record_failed_login_v2) e de 20251231132341 (clear_login_attempts). Antes
-- deste cenario a contagem de tentativas, a janela de bloqueio e a liberacao
-- nao eram executadas por nenhum teste: o e2e intercepta as duas RPCs.
-- ===========================================================================
DO $$
DECLARE
  v_email  text := 'lockout-184@example.com';
  v_ip     inet := '203.0.113.184';
  v_r      record;
  v_ok     boolean;
BEGIN
  DELETE FROM login_attempts WHERE email = v_email OR ip_address = v_ip;
  DELETE FROM blocked_ips WHERE ip_address = v_ip;

  -- Conta limpa nao esta bloqueada.
  SELECT * INTO v_r FROM public.check_login_lockout_v2(v_email, v_ip);
  PERFORM public.assert_true(v_r.is_locked = false AND v_r.attempt_count = 0,
    'cenario 13: conta sem historico nao esta bloqueada');

  -- 1a e 2a tentativas: contam, mas nao bloqueiam (limiar e 3).
  SELECT * INTO v_r FROM public.record_failed_login_v2(v_email, v_ip, 'teste');
  PERFORM public.assert_true(v_r.is_locked = false AND v_r.attempt_count = 1,
    'cenario 13: 1a tentativa nao bloqueia');
  SELECT * INTO v_r FROM public.record_failed_login_v2(v_email, v_ip, 'teste');
  PERFORM public.assert_true(v_r.is_locked = false AND v_r.attempt_count = 2,
    'cenario 13: 2a tentativa ainda nao bloqueia');
  SELECT * INTO v_r FROM public.check_login_lockout_v2(v_email, v_ip);
  PERFORM public.assert_true(v_r.is_locked = false AND v_r.attempt_count = 2,
    'cenario 13: apos 2 tentativas o login ainda e permitido');

  -- 3a tentativa: bloqueia por 1 minuto.
  SELECT * INTO v_r FROM public.record_failed_login_v2(v_email, v_ip, 'teste');
  PERFORM public.assert_true(v_r.is_locked = true AND v_r.attempt_count = 3,
    'cenario 13: 3a tentativa bloqueia');
  PERFORM public.assert_true(v_r.lockout_seconds = 60,
    'cenario 13: 3a tentativa bloqueia por 60 s (recebido ' || v_r.lockout_seconds || ')');

  -- Dentro da janela o login continua bloqueado.
  SELECT * INTO v_r FROM public.check_login_lockout_v2(v_email, v_ip);
  PERFORM public.assert_true(v_r.is_locked = true AND v_r.block_reason IS NOT NULL,
    'cenario 13: dentro da janela o bloqueio continua ativo');

  -- Passada a janela, volta a liberar.
  UPDATE login_attempts SET locked_until = now() - interval '1 second' WHERE email = v_email;
  SELECT * INTO v_r FROM public.check_login_lockout_v2(v_email, v_ip);
  PERFORM public.assert_true(v_r.is_locked = false AND v_r.attempt_count = 3,
    'cenario 13: passada a janela o login e liberado');

  -- Escalonamento: 4a tentativa -> 5 min, 5a -> 15 min.
  SELECT * INTO v_r FROM public.record_failed_login_v2(v_email, v_ip, 'teste');
  PERFORM public.assert_true(v_r.lockout_seconds = 300,
    'cenario 13: 4a tentativa bloqueia por 5 min (recebido ' || v_r.lockout_seconds || ')');
  UPDATE login_attempts SET locked_until = now() - interval '1 second' WHERE email = v_email;
  SELECT * INTO v_r FROM public.record_failed_login_v2(v_email, v_ip, 'teste');
  PERFORM public.assert_true(v_r.lockout_seconds = 900,
    'cenario 13: 5a tentativa bloqueia por 15 min (recebido ' || v_r.lockout_seconds || ')');

  -- Reset de 24 h: a primeira tentativa e antiga, o historico some.
  UPDATE login_attempts
     SET first_attempt_at = now() - interval '25 hours',
         last_attempt_at  = now() - interval '25 hours',
         locked_until     = NULL
   WHERE email = v_email;
  SELECT * INTO v_r FROM public.check_login_lockout_v2(v_email, v_ip);
  PERFORM public.assert_true(v_r.is_locked = false AND v_r.attempt_count = 0,
    'cenario 13: apos 24 h o historico e descartado');
  PERFORM public.assert_true(NOT EXISTS (SELECT 1 FROM login_attempts WHERE email = v_email),
    'cenario 13: apos 24 h a linha de tentativas some');

  -- Caminho de IP: 20 tentativas em 1 h bloqueiam o IP por 1 h.
  DELETE FROM login_attempts WHERE ip_address = v_ip;
  INSERT INTO login_attempts (email, ip_address, attempt_count, last_attempt_at)
  SELECT 'atacante' || g || '@example.com', v_ip, 1, now()
    FROM generate_series(1, 20) g;
  SELECT * INTO v_r FROM public.check_login_lockout_v2('outra-conta@example.com', v_ip);
  PERFORM public.assert_true(v_r.is_ip_blocked = true AND v_r.remaining_seconds = 3600,
    'cenario 13: 20 tentativas do mesmo IP bloqueiam o IP por 1 h');
  PERFORM public.assert_true(
    (SELECT count(*) FROM blocked_ips WHERE ip_address = v_ip AND expires_at > now()) = 1,
    'cenario 13: o IP bloqueado fica registrado em blocked_ips');

  -- IP bloqueado permanentemente tambem barra, mesmo antes das 20 tentativas.
  UPDATE blocked_ips SET is_permanent = true, expires_at = NULL WHERE ip_address = v_ip;
  SELECT * INTO v_r FROM public.check_login_lockout_v2('terceira-conta@example.com', v_ip);
  PERFORM public.assert_true(v_r.is_ip_blocked = true,
    'cenario 13: IP bloqueado permanentemente e barrado');

  -- clear_login_attempts zera o historico da conta (caminho do login com sucesso).
  DELETE FROM login_attempts WHERE email = v_email;
  PERFORM public.record_failed_login_v2(v_email, NULL, 'teste');
  PERFORM public.record_failed_login_v2(v_email, NULL, 'teste');
  PERFORM public.clear_login_attempts(v_email);
  PERFORM public.assert_true(NOT EXISTS (SELECT 1 FROM login_attempts WHERE email = v_email),
    'cenario 13: clear_login_attempts zera o historico da conta');
  SELECT * INTO v_r FROM public.check_login_lockout_v2(v_email, NULL);
  PERFORM public.assert_true(v_r.is_locked = false AND v_r.attempt_count = 0,
    'cenario 13: apos o clear a conta volta a estar livre');

  -- Limpeza.
  DELETE FROM login_attempts WHERE email = v_email OR ip_address = v_ip;
  DELETE FROM blocked_ips WHERE ip_address = v_ip;
END $$;

\echo ''

-- ---------------------------------------------------------------------------
-- Cenarios 14 e 15 — absorvidos de supabase/tests/geo_trigger.test.sql (etapa 225).
-- Eram exercitados apenas por um job de CI que recortava a migration por faixa de
-- linha fixa; agora rodam no harness, que copia a funcao pelo nome.
-- ---------------------------------------------------------------------------
-- Cenario 14 — fora do raio e com ETA alto: nenhum evento. O motorista a 3 km
--          ainda nao esta "chegando" — avisar aqui seria alarme falso.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  v_order uuid;
  v_events integer;
  v_dist numeric;
BEGIN
  INSERT INTO lalamove_orders (lalamove_id, lalamove_status, pickup_latitude, pickup_longitude)
  VALUES ('T-CASE3', 'ON_GOING', -25.4284, -49.2733) RETURNING id INTO v_order;

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude, eta_minutes)
  VALUES (v_order, gen_random_uuid(), -25.4550, -49.2733, 40);   -- ~3 km ao sul

  SELECT count(*) INTO v_events FROM order_geo_events WHERE order_id = v_order;
  ASSERT v_events = 0, format('cenario 14: longe e com ETA alto nao deve emitir, veio %s', v_events);

  SELECT distance_to_next_stop_m INTO v_dist FROM active_tracking WHERE order_id = v_order;
  ASSERT v_dist > 2000, format('cenario 14: distancia deve refletir os ~3 km, veio %s', v_dist);
  RAISE NOTICE 'ok: cenario absorvido (etapa 225) passou';
END; $test$;

-- ---------------------------------------------------------------------------
-- Cenario 15 — ETA baixo com distancia grande ainda avisa: o criterio e
--          "raio OU eta", o que vier primeiro (decisao D4).
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  v_order uuid;
  v_events integer;
BEGIN
  INSERT INTO lalamove_orders (lalamove_id, lalamove_status, pickup_latitude, pickup_longitude)
  VALUES ('T-CASE4', 'ON_GOING', -25.4284, -49.2733) RETURNING id INTO v_order;

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude, eta_minutes)
  VALUES (v_order, gen_random_uuid(), -25.4550, -49.2733, 4);

  SELECT count(*) INTO v_events FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_events = 1, format('cenario 15: ETA <= 5 min deve avisar mesmo longe, veio %s', v_events);
  RAISE NOTICE 'ok: cenario absorvido (etapa 225) passou';
END; $test$;

-- ---------------------------------------------------------------------------



-- ---------------------------------------------------------------------------
-- Cenario 16 — funcoes puras de geometria (absorvido de geo_functions.test.sql,
-- etapa 225): haversine, ponto-segmento e ponto-polilinha sem banco de trajeto.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  d double precision;
  r record;
  seg double precision := 0.0;
  poly jsonb := '[{"lat":-25.4400,"lng":-49.2700},{"lat":-25.4500,"lng":-49.2700}]'::jsonb;
BEGIN
  -- 1. haversine: Centro de Curitiba -> Jardim Botanico (4,16 km geodesicos)
  d := public.geo_haversine_m(-25.4284, -49.2733, -25.4480, -49.2380);
  ASSERT d BETWEEN 4050 AND 4270, format('Centro->Jardim Botanico: esperado ~4160 m, veio %s', d);

  -- 2. haversine: 0.001 grau de latitude ~ 111 m
  d := public.geo_haversine_m(-25.4284, -49.2733, -25.4274, -49.2733);
  ASSERT d BETWEEN 105 AND 117, format('0.001 grau lat: esperado ~111 m, veio %s', d);

  -- 3. haversine: mesmo ponto = 0
  d := public.geo_haversine_m(-25.4284, -49.2733, -25.4284, -49.2733);
  ASSERT d = 0, format('mesmo ponto deve dar 0, veio %s', d);

  -- 4. ponto sobre o segmento = 0
  d := public.geo_point_to_segment_m(-25.4450, -49.2700, -25.4400, -49.2700, -25.4500, -49.2700);
  ASSERT d < 1, format('ponto sobre segmento deve dar ~0, veio %s', d);

  -- 5. ponto a 0.01 grau de longitude do segmento (~1.000 m nesta latitude)
  d := public.geo_point_to_segment_m(-25.4450, -49.2600, -25.4400, -49.2700, -25.4500, -49.2700);
  ASSERT d BETWEEN 900 AND 1100, format('ponto a 0.01 grau: esperado ~1000 m, veio %s', d);

  -- 6. polilinha de 2 vertices = menor distancia entre os dois segmentos
  d := public.geo_point_to_polyline_m(-25.4450, -49.2600, poly);
  ASSERT d BETWEEN 900 AND 1100, format('polilinha: esperado ~1000 m, veio %s', d);

  -- 7. polilinha vazia nao explode (devolve NULL)
  d := public.geo_point_to_polyline_m(-25.4450, -49.2600, '[]'::jsonb);
  ASSERT d IS NULL, format('polilinha vazia deve devolver NULL, veio %s', d);

  RAISE NOTICE 'cenario 16: 7 asserts de geometria OK';
END;
$test$;

-- ===========================================================================
-- Cenario 17 — etapa 234: o status de rastreamento tem um so vocabulario
-- O escritor de encerramento gravava 'ended' (minusculo) e todo leitor compara
-- com 'ACTIVE'/'ENDED'; o pedido encerrado continuava parecendo ativo.
-- ===========================================================================
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000017';
  v_n integer;
BEGIN
  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      scheduled_at)
  VALUES (v_order, 'LM-END-17', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288, now() - interval '90 minutes');

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '66666666-1111-4000-8000-000000000017', -25.4295963, -49.2712724, 40, 'ACTIVE');

  -- 1. encerrar grava a caixa canonica
  PERFORM public.end_order_tracking(v_order, 'teste');
  SELECT count(*) INTO v_n FROM active_tracking
   WHERE order_id = v_order AND tracking_status = 'ENDED';
  ASSERT v_n = 1, 'encerrar deveria gravar ENDED';

  -- 2. a segunda chamada nao encontra mais nada para encerrar (filtro na mesma caixa)
  ASSERT public.end_order_tracking(v_order, 'teste') = 0,
    'encerrar de novo deveria devolver 0 (filtro com a caixa trocada recontaria a linha)';

  -- 3. nenhum status em minuscula ficou para tras
  SELECT count(*) INTO v_n FROM active_tracking
   WHERE tracking_status IS NOT NULL AND tracking_status <> upper(tracking_status);
  ASSERT v_n = 0, format('sobrou status fora da caixa canonica: %s', v_n);

  RAISE NOTICE 'cenario 17 (etapa 234): status ENDED canonico e encerramento idempotente OK';
END;
$test$;

-- ===========================================================================
-- Cenario 18 — etapa 241: primeiro ping no ponto de coleta nao aborta o rastreio
-- Cobertura de regressao: em INSERT o trigger le OLD.near_stop_cycles. No Postgres
-- OLD e legivel em BEFORE INSERT (todos os campos NULL), entao o caminho ja era
-- seguro; o cenario garante que continue (se alguem trocar OLD por NEW, conta errado).
-- ===========================================================================
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000018';
  v_n integer;
  v_cycles integer;
BEGIN
  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      scheduled_at)
  VALUES (v_order, 'LM-INS-18', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288, now() + interval '2 hours');

  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 0, -25.4295963, -49.2712724), (v_order, 1, -25.4433, -49.2288);

  -- Motorista ja parado exatamente na coleta no primeiro ping.
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '66666666-1111-4000-8000-000000000018', -25.4295963, -49.2712724, 1, 'ACTIVE');

  SELECT count(*) INTO v_n FROM active_tracking WHERE order_id = v_order;
  ASSERT v_n = 1, 'o INSERT do primeiro ping deveria ter passado';

  SELECT near_stop_cycles INTO v_cycles FROM active_tracking WHERE order_id = v_order;
  ASSERT v_cycles = 1, format('primeiro ping no ponto deveria contar 1 ciclo, veio %s', v_cycles);

  RAISE NOTICE 'cenario 18 (etapa 241): primeiro ping no ponto de coleta nao aborta OK';
END;
$test$;

-- ===========================================================================
-- Cenario 22 — etapa 246 (PR #537): PENDING recebe o aviso de COLETA.
-- `_shared/orderStatus.ts` traduz ASSIGNING_DRIVER -> PENDING, entao `PENDING` e o
-- status que lalamove-webhook grava durante toda a janela em que o motorista esta
-- indo buscar o pedido. Antes desta etapa a lista de coleta nao o incluía: nenhum
-- DRIVER_APPROACHING_PICKUP saia justamente no trecho mais comum do fluxo.
-- `lalamove_status` fica NULL de proposito: e o estado real da coluna em producao
-- (nenhum caminho de codigo a escreve), entao o trigger le o enum em `status`.
-- ===========================================================================
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000024';
  v_n integer;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      scheduled_at, driver_name, driver_plate)
  VALUES (v_order, 'LM-PEND-22', NULL, 'PENDING',
      -25.4295963, -49.2712724, -25.4433, -49.2288, now() + interval '1 hour',
      'Motorista Pendente', 'PND1C23');

  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude, contact_name, contact_phone)
  VALUES (v_order, 0, -25.4295963, -49.2712724, 'Fornecedor', '+5541999990031'),
         (v_order, 1, -25.4433, -49.2288, 'Cliente', '+5541999990032');

  -- Motorista a ~130 m da coleta, ETA 5 min: dentro do raio de aproximacao.
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index)
  VALUES (v_order, '66666666-1111-4000-8000-000000000024',
      -25.43070, -49.27110, 5, 'ACTIVE', 0);

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP';
  PERFORM public.assert_true(v_n = 1,
    'cenario 22: PENDING (ASSIGNING_DRIVER) emite DRIVER_APPROACHING_PICKUP (recebido '||v_n||')');
END;
$test$;

-- ===========================================================================
-- Cenario 23 — etapa 246 (PR #537): DELIVERING recebe o aviso de ENTREGA.
-- `DELIVERING` e o valor do enum para "coletado, em rota". O bloco de entrega
-- aceitava so PICKED_UP/ON_GOING, entao o cliente nao era avisado de que o
-- motorista estava chegando com o pedido.
-- ===========================================================================
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000025';
  v_n integer;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      scheduled_at, driver_name, driver_plate)
  VALUES (v_order, 'LM-DLV-23', 'DELIVERING', 'DELIVERING',
      -25.4295963, -49.2712724, -25.4433, -49.2288, now() + interval '1 hour',
      'Motorista Rota', 'DLV1D23');

  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude, contact_name, contact_phone)
  VALUES (v_order, 0, -25.4295963, -49.2712724, 'Fornecedor', '+5541999990041'),
         (v_order, 1, -25.4433, -49.2288, 'Cliente', '+5541999990042');

  -- Coleta ja consumida: a parada perseguida e a 1 (entrega), a ~130 m.
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index, distance_to_next_stop_m)
  VALUES (v_order, '66666666-1111-4000-8000-000000000025',
      -25.44220, -49.22880, 5, 'ACTIVE', 1, 130);

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  PERFORM public.assert_true(v_n = 1,
    'cenario 23: DELIVERING emite DRIVER_APPROACHING_DELIVERY (recebido '||v_n||')');
END;
$test$;

-- ============================================================================
-- Cenario 19 (etapa 61): job travado incrementa `attempts` e vira FAILED
--
-- A versao antiga de process_job_queue devolvia o job preso para PENDING sem
-- somar a tentativa: o job que sempre morre em PROCESSING era redisparado
-- indefinidamente. Aqui a funcao real de 20261231140000 e exercitada com vault,
-- net.http_post e get_next_jobs stubados (o teste nao tem rede nem a extension).
-- ============================================================================
DO $test$
DECLARE
  v_job   uuid;
  v_att   integer;
  v_st    text;
  v_start timestamptz;
BEGIN
  CREATE SCHEMA IF NOT EXISTS vault;
  CREATE TABLE IF NOT EXISTS vault.decrypted_secrets (name text, decrypted_secret text);
  DELETE FROM vault.decrypted_secrets WHERE name = 'dispatcher_key';
  INSERT INTO vault.decrypted_secrets (name, decrypted_secret)
  VALUES ('dispatcher_key', 'chave-de-teste');

  CREATE SCHEMA IF NOT EXISTS net;
  CREATE OR REPLACE FUNCTION net.http_post(url text, headers jsonb DEFAULT '{}'::jsonb,
      body jsonb DEFAULT '{}'::jsonb, timeout_milliseconds integer DEFAULT 5000)
  RETURNS bigint LANGUAGE sql AS $stub$ SELECT 1::bigint $stub$;

  -- Colunas que a funcao real usa e o stub minimo de 00_stubs.sql nao tem.
  ALTER TABLE public.job_queue
    ADD COLUMN IF NOT EXISTS error_message text,
    ADD COLUMN IF NOT EXISTS error_stack text,
    ADD COLUMN IF NOT EXISTS updated_at timestamptz DEFAULT now();

  CREATE TABLE IF NOT EXISTS public.job_queue_processing_log (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    processed integer, succeeded integer, failed integer, skipped integer,
    duration_ms integer, metadata jsonb DEFAULT '{}'::jsonb, created_at timestamptz DEFAULT now()
  );

  -- Reserva a linha como o dispatcher real faz.
  CREATE OR REPLACE FUNCTION public.mark_job_processing(p_job_id uuid)
  RETURNS boolean LANGUAGE plpgsql AS $body$
  BEGIN
    UPDATE public.job_queue SET status = 'PROCESSING', started_at = now()
     WHERE id = p_job_id AND status = 'PENDING';
    RETURN FOUND;
  END; $body$;

  -- get_next_jobs devolve sempre o mesmo job: e o pior caso do laco infinito.
  CREATE OR REPLACE FUNCTION public.get_next_jobs(p_limit integer, p_types text[] DEFAULT NULL)
  RETURNS SETOF public.job_queue LANGUAGE sql STABLE AS $body$
    SELECT * FROM public.job_queue
     WHERE status = 'PENDING'
     ORDER BY id
     LIMIT p_limit;
  $body$;

  DELETE FROM job_queue WHERE dedup_key = 'qa061:travado';
  INSERT INTO job_queue (type, payload, status, attempts, max_attempts, dedup_key, started_at)
  VALUES ('eta_refresh', '{}'::jsonb, 'PROCESSING', 0, 3, 'qa061:travado', now() - interval '30 minutes')
  RETURNING id INTO v_job;

  PERFORM process_job_queue(1);

  -- O dreno real redespacha o job reenfileirado na mesma rodada: ele fica
  -- PENDING aguardando, ou volta a PROCESSING com started_at fresco. O que nao
  -- pode acontecer e continuar travado com o started_at antigo.
  SELECT attempts, status, started_at INTO v_att, v_st, v_start FROM job_queue WHERE id = v_job;
  ASSERT v_att = 1, format('job travado deveria sair com attempts=1, veio %s', v_att);
  ASSERT v_st = 'PENDING' OR (v_st = 'PROCESSING' AND v_start > now() - interval '5 minutes'),
    format('job travado com folga deveria voltar para PENDING ou ser redesparado, veio %s com started_at %s', v_st, v_start);

  -- Segunda rodada: agora ele ja foi executado (PENDING -> PROCESSING) e travou de novo.
  UPDATE job_queue SET status = 'PROCESSING', started_at = now() - interval '30 minutes' WHERE id = v_job;
  PERFORM process_job_queue(1);
  SELECT attempts, status, started_at INTO v_att, v_st, v_start FROM job_queue WHERE id = v_job;
  ASSERT v_att = 2, format('segunda travada deveria somar a 2a tentativa, veio %s', v_att);
  ASSERT v_st = 'PENDING' OR (v_st = 'PROCESSING' AND v_start > now() - interval '5 minutes'),
    format('com 2 de 3 tentativas ainda deveria seguir rodando, veio %s com started_at %s', v_st, v_start);

  -- Terceira: atingiu max_attempts, para de rodar.
  UPDATE job_queue SET status = 'PROCESSING', started_at = now() - interval '30 minutes' WHERE id = v_job;
  PERFORM process_job_queue(1);
  SELECT attempts, status INTO v_att, v_st FROM job_queue WHERE id = v_job;
  ASSERT v_att = 3, format('terceira travada deveria chegar a attempts=3, veio %s', v_att);
  ASSERT v_st = 'FAILED', format('ao atingir max_attempts o job para de rodar e vira FAILED, veio %s', v_st);

  DELETE FROM job_queue WHERE id = v_job;
  RAISE NOTICE 'cenario 19 (etapa 61): job travado incrementa attempts e vira FAILED OK';
END;
$test$;


-- ===========================================================================
-- Cenarios 24 a 26 — fecham a absorcao de supabase/tests/geo_trigger.test.sql
-- (etapa 225). A absorcao levou so os casos 3 e 4 (por raio/ETA); ficaram de
-- fora o enfileiramento com chave `geo:`, a idempotencia da aproximacao, o
-- "chegou" exigindo 2 ciclos, a notificacao de ENTREGA (ligada e desligada) e o
-- pedido sem coordenada de parada. Sem eles, uma regressao nesses caminhos so
-- aparecia no arquivo antigo, que nao roda mais no harness.
-- ===========================================================================

-- Cenario 24 — aproximacao: 1 evento, 1 job com chave `geo:`, destinatario da
--               coleta e idempotencia; "chegou" so no 2o ciclo dentro do raio.
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000027';
  v_n integer;
  v_job text;
  v_to text;
  v_dist numeric;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      pickup_contact_phone, driver_name, driver_plate)
  VALUES (v_order, 'LM-APR-19', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288,
      '+5541999998888', 'Motorista Apr', 'APR1C19');

  -- ~6 m da coleta: dentro do raio de aproximacao (500 m) E do raio de chegada (100 m).
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '77777777-1111-4000-8000-000000000019', -25.4296500, -49.2712724, 2, 'ACTIVE');

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_n = 1, format('cenario 24: 1 evento de aproximacao no 1o ciclo, veio %s', v_n);

  SELECT distance_to_next_stop_m INTO v_dist FROM active_tracking WHERE order_id = v_order;
  ASSERT v_dist IS NOT NULL AND v_dist < 500,
    format('cenario 24: distancia a coleta deve ser < 500 m, veio %s', v_dist);

  SELECT j.dedup_key INTO v_job FROM job_queue j
    JOIN order_geo_events e ON e.job_id = j.id
   WHERE e.order_id = v_order AND e.event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_job IS NOT NULL AND v_job LIKE 'geo:%',
    format('cenario 24: job de notificacao com chave geo: esperado, veio %s', v_job);

  SELECT e.payload -> 'recipients' -> 0 ->> 'to' INTO v_to FROM order_geo_events e
   WHERE e.order_id = v_order AND e.event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_to = '+5541999998888',
    format('cenario 24: destinatario da coleta deve ser o telefone do pedido, veio %s', v_to);

  -- 1 ciclo dentro de 100 m ainda nao e "chegou": um ping solto pode ser ruido de GPS.
  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_ARRIVED_PICKUP';
  ASSERT v_n = 0, format('cenario 24: 1 ciclo nao deve emitir "chegou", veio %s', v_n);

  UPDATE active_tracking SET current_latitude = -25.4296600 WHERE order_id = v_order;   -- 2o ciclo

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_ARRIVED_PICKUP';
  ASSERT v_n = 1, format('cenario 24: 2 ciclos dentro de 100 m devem emitir "chegou", veio %s', v_n);

  -- idempotencia: outro ping dentro do raio nao duplica o aviso de aproximacao
  UPDATE active_tracking SET current_latitude = -25.4296700 WHERE order_id = v_order;
  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_n = 1, format('cenario 24: aproximacao nao duplica em pings seguidos, veio %s', v_n);

  RAISE NOTICE 'cenario 24: aproximacao + chegou em 2 ciclos OK';
END; $test$;

-- Cenario 25 — notificacao da ENTREGA: com notify_delivery_contact=false o
--               evento fica registrado mas sem job ('skipped'); com true,
--               enfileira com chave `geo:`. Cobre a perda de v_notify_del na
--               reescrita da 20261122131000 (corrigida em 20261128230000).
DO $test$
DECLARE
  v_off uuid := '77777777-0000-4000-8000-000000000028';
  v_on  uuid := '77777777-0000-4000-8000-000000000029';
  v_status text;
  v_job text;
BEGIN
  DELETE FROM active_tracking WHERE order_id IN (v_off, v_on);
  DELETE FROM order_geo_events WHERE order_id IN (v_off, v_on);
  DELETE FROM alerts WHERE order_id IN (v_off, v_on);
  DELETE FROM lalamove_stops WHERE order_id IN (v_off, v_on);
  DELETE FROM lalamove_orders WHERE id IN (v_off, v_on);

  -- 20a: comportamento padrao (D5) — entrega desligada.
  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      notify_delivery_contact)
  VALUES (v_off, 'LM-DLV-20A', 'PICKED_UP', 'PICKED_UP',
      -25.4284, -49.2733, -25.4480, -49.2380, false);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude, contact_name, contact_phone)
  VALUES (v_off, 1, -25.4480, -49.2380, 'Cliente 20A', '+5541999992020');
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index)
  VALUES (v_off, '77777777-1111-4000-8000-000000000020', -25.4480, -49.2378, 3, 'ACTIVE', 1);

  SELECT notification_status INTO v_status FROM order_geo_events
   WHERE order_id = v_off AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_status = 'skipped', format('cenario 25: entrega desligada deve registrar skipped, veio %s', v_status);

  SELECT j.dedup_key INTO v_job FROM job_queue j
    JOIN order_geo_events e ON e.job_id = j.id
   WHERE e.order_id = v_off AND e.event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_job IS NULL, format('cenario 25: entrega desligada nao pode enfileirar, veio %s', v_job);

  -- 20b: entrega ligada — precisa enfileirar, senao o cliente nunca recebe o aviso.
  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      notify_delivery_contact)
  VALUES (v_on, 'LM-DLV-20B', 'PICKED_UP', 'PICKED_UP',
      -25.4284, -49.2733, -25.4480, -49.2380, true);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude, contact_name, contact_phone)
  VALUES (v_on, 1, -25.4480, -49.2380, 'Cliente 20B', '+5541999992021');
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index)
  VALUES (v_on, '77777777-1111-4000-8000-000000000021', -25.4480, -49.2378, 3, 'ACTIVE', 1);

  SELECT notification_status INTO v_status FROM order_geo_events
   WHERE order_id = v_on AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_status = 'queued', format('cenario 25: entrega ligada deve ficar queued, veio %s', v_status);

  SELECT j.dedup_key INTO v_job FROM job_queue j
    JOIN order_geo_events e ON e.job_id = j.id
   WHERE e.order_id = v_on AND e.event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_job IS NOT NULL AND v_job LIKE 'geo:%',
    format('cenario 25: entrega ligada deve enfileirar com chave geo:, veio %s', v_job);

  RAISE NOTICE 'cenario 25: notificacao de entrega ligada/desligada OK';
END; $test$;

-- Cenario 26 — pedido sem coordenada de parada: nenhum evento e nenhuma
--               excecao. Sem ponto de referencia a distancia seria inventada.
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000030';
  v_n integer;
  v_dist numeric;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status)
  VALUES (v_order, 'LM-NOCOORD-21', 'ON_GOING', 'ON_GOING');

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '77777777-1111-4000-8000-000000000030', -25.4284, -49.2733, 2, 'ACTIVE');

  SELECT count(*) INTO v_n FROM order_geo_events WHERE order_id = v_order;
  ASSERT v_n = 0, format('cenario 26: sem coordenada de parada nao deve emitir, veio %s', v_n);

  SELECT distance_to_next_stop_m INTO v_dist FROM active_tracking WHERE order_id = v_order;
  ASSERT v_dist IS NULL, format('cenario 26: distancia deve ficar nula, veio %s', v_dist);

  RAISE NOTICE 'cenario 26: pedido sem coordenada nao emite OK';
END; $test$;

-- Cenarios 19 a 21 — fecham a absorcao de supabase/tests/geo_trigger.test.sql
-- (etapa 225). A absorcao levou so os casos 3 e 4 (por raio/ETA); ficaram de
-- fora o enfileiramento com chave `geo:`, a idempotencia da aproximacao, o
-- "chegou" exigindo 2 ciclos, a notificacao de ENTREGA (ligada e desligada) e o
-- pedido sem coordenada de parada. Sem eles, uma regressao nesses caminhos so
-- aparecia no arquivo antigo, que nao roda mais no harness.
-- ===========================================================================

-- Cenario 19 — aproximacao: 1 evento, 1 job com chave `geo:`, destinatario da
--               coleta e idempotencia; "chegou" so no 2o ciclo dentro do raio.
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000019';
  v_n integer;
  v_job text;
  v_to text;
  v_dist numeric;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      pickup_contact_phone, driver_name, driver_plate)
  VALUES (v_order, 'LM-APR-19', 'ON_GOING', 'ON_GOING',
      -25.4295963, -49.2712724, -25.4433, -49.2288,
      '+5541999998888', 'Motorista Apr', 'APR1C19');

  -- ~6 m da coleta: dentro do raio de aproximacao (500 m) E do raio de chegada (100 m).
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '77777777-1111-4000-8000-000000000019', -25.4296500, -49.2712724, 2, 'ACTIVE');

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_n = 1, format('cenario 19: 1 evento de aproximacao no 1o ciclo, veio %s', v_n);

  SELECT distance_to_next_stop_m INTO v_dist FROM active_tracking WHERE order_id = v_order;
  ASSERT v_dist IS NOT NULL AND v_dist < 500,
    format('cenario 19: distancia a coleta deve ser < 500 m, veio %s', v_dist);

  SELECT j.dedup_key INTO v_job FROM job_queue j
    JOIN order_geo_events e ON e.job_id = j.id
   WHERE e.order_id = v_order AND e.event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_job IS NOT NULL AND v_job LIKE 'geo:%',
    format('cenario 19: job de notificacao com chave geo: esperado, veio %s', v_job);

  SELECT e.payload -> 'recipients' -> 0 ->> 'to' INTO v_to FROM order_geo_events e
   WHERE e.order_id = v_order AND e.event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_to = '+5541999998888',
    format('cenario 19: destinatario da coleta deve ser o telefone do pedido, veio %s', v_to);

  -- 1 ciclo dentro de 100 m ainda nao e "chegou": um ping solto pode ser ruido de GPS.
  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_ARRIVED_PICKUP';
  ASSERT v_n = 0, format('cenario 19: 1 ciclo nao deve emitir "chegou", veio %s', v_n);

  UPDATE active_tracking SET current_latitude = -25.4296600 WHERE order_id = v_order;   -- 2o ciclo

  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_ARRIVED_PICKUP';
  ASSERT v_n = 1, format('cenario 19: 2 ciclos dentro de 100 m devem emitir "chegou", veio %s', v_n);

  -- idempotencia: outro ping dentro do raio nao duplica o aviso de aproximacao
  UPDATE active_tracking SET current_latitude = -25.4296700 WHERE order_id = v_order;
  SELECT count(*) INTO v_n FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_PICKUP';
  ASSERT v_n = 1, format('cenario 19: aproximacao nao duplica em pings seguidos, veio %s', v_n);

  RAISE NOTICE 'cenario 19: aproximacao + chegou em 2 ciclos OK';
END; $test$;

-- Cenario 20 — notificacao da ENTREGA: com notify_delivery_contact=false o
--               evento fica registrado mas sem job ('skipped'); com true,
--               enfileira com chave `geo:`. Cobre a perda de v_notify_del na
--               reescrita da 20261122131000 (corrigida em 20261128230000).
DO $test$
DECLARE
  v_off uuid := '77777777-0000-4000-8000-000000000020';
  v_on  uuid := '77777777-0000-4000-8000-000000000021';
  v_status text;
  v_job text;
BEGIN
  DELETE FROM active_tracking WHERE order_id IN (v_off, v_on);
  DELETE FROM order_geo_events WHERE order_id IN (v_off, v_on);
  DELETE FROM alerts WHERE order_id IN (v_off, v_on);
  DELETE FROM lalamove_stops WHERE order_id IN (v_off, v_on);
  DELETE FROM lalamove_orders WHERE id IN (v_off, v_on);

  -- 20a: comportamento padrao (D5) — entrega desligada.
  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      notify_delivery_contact)
  VALUES (v_off, 'LM-DLV-20A', 'PICKED_UP', 'PICKED_UP',
      -25.4284, -49.2733, -25.4480, -49.2380, false);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude, contact_name, contact_phone)
  VALUES (v_off, 1, -25.4480, -49.2380, 'Cliente 20A', '+5541999992020');
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index)
  VALUES (v_off, '77777777-1111-4000-8000-000000000020', -25.4480, -49.2378, 3, 'ACTIVE', 1);

  SELECT notification_status INTO v_status FROM order_geo_events
   WHERE order_id = v_off AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_status = 'skipped', format('cenario 20: entrega desligada deve registrar skipped, veio %s', v_status);

  SELECT j.dedup_key INTO v_job FROM job_queue j
    JOIN order_geo_events e ON e.job_id = j.id
   WHERE e.order_id = v_off AND e.event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_job IS NULL, format('cenario 20: entrega desligada nao pode enfileirar, veio %s', v_job);

  -- 20b: entrega ligada — precisa enfileirar, senao o cliente nunca recebe o aviso.
  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status,
      pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude,
      notify_delivery_contact)
  VALUES (v_on, 'LM-DLV-20B', 'PICKED_UP', 'PICKED_UP',
      -25.4284, -49.2733, -25.4480, -49.2380, true);
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude, contact_name, contact_phone)
  VALUES (v_on, 1, -25.4480, -49.2380, 'Cliente 20B', '+5541999992021');
  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status, next_stop_index)
  VALUES (v_on, '77777777-1111-4000-8000-000000000021', -25.4480, -49.2378, 3, 'ACTIVE', 1);

  SELECT notification_status INTO v_status FROM order_geo_events
   WHERE order_id = v_on AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_status = 'queued', format('cenario 20: entrega ligada deve ficar queued, veio %s', v_status);

  SELECT j.dedup_key INTO v_job FROM job_queue j
    JOIN order_geo_events e ON e.job_id = j.id
   WHERE e.order_id = v_on AND e.event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_job IS NOT NULL AND v_job LIKE 'geo:%',
    format('cenario 20: entrega ligada deve enfileirar com chave geo:, veio %s', v_job);

  RAISE NOTICE 'cenario 20: notificacao de entrega ligada/desligada OK';
END; $test$;

-- Cenario 21 — pedido sem coordenada de parada: nenhum evento e nenhuma
--               excecao. Sem ponto de referencia a distancia seria inventada.
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000022';
  v_n integer;
  v_dist numeric;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status)
  VALUES (v_order, 'LM-NOCOORD-21', 'ON_GOING', 'ON_GOING');

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      eta_minutes, tracking_status)
  VALUES (v_order, '77777777-1111-4000-8000-000000000022', -25.4284, -49.2733, 2, 'ACTIVE');

  SELECT count(*) INTO v_n FROM order_geo_events WHERE order_id = v_order;
  ASSERT v_n = 0, format('cenario 21: sem coordenada de parada nao deve emitir, veio %s', v_n);

  SELECT distance_to_next_stop_m INTO v_dist FROM active_tracking WHERE order_id = v_order;
  ASSERT v_dist IS NULL, format('cenario 21: distancia deve ficar nula, veio %s', v_dist);

  RAISE NOTICE 'cenario 21: pedido sem coordenada nao emite OK';
END; $test$;
\echo '================================================'
\echo ' TUDO OK — todos os cenarios passaram'
\echo '================================================'
