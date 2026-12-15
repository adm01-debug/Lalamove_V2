-- Testes de comportamento do trigger geo_evaluate_tracking que ficaram sem
-- cobertura quando `geo_trigger.test.sql` foi removido na etapa 225: so os casos
-- 3 e 4 sobreviveram (como cenarios 14 e 15 de 02_scenarios.sql).
--
-- Recuperado da versao anterior a `da1faa359` (#777), adaptado ao harness atual:
-- os casos 1 e 2 (aproximacao e idempotencia) ja estao cobertos pelos cenarios
-- de 02_scenarios.sql; aqui ficam os 6 que nao estavam.
--
-- Cada caso le o que o trigger gravou em active_tracking (NEW da linha) e em
-- order_geo_events. ASSERT que falha levanta excecao e o psql sai != 0.

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------
-- Caso 5 - "chegou" exige 2 ciclos dentro de arrived_radius_m (100 m).
--          Um unico ping dentro do raio pode ser ruido de GPS.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  v_order uuid;
  v_events integer;
  v_cycles integer;
BEGIN
  INSERT INTO lalamove_orders (lalamove_id, lalamove_status, pickup_latitude, pickup_longitude)
  VALUES ('T-GEOTRIG-5', 'ON_GOING', -25.4284, -49.2733) RETURNING id INTO v_order;

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude)
  VALUES (v_order, gen_random_uuid(), -25.42845, -49.27330);   -- ~6 m: 1o ciclo

  SELECT near_stop_cycles INTO v_cycles FROM active_tracking WHERE order_id = v_order;
  ASSERT v_cycles = 1, format('caso 5: 1o ciclo dentro de 100 m deve contar 1, veio %s', v_cycles);
  SELECT count(*) INTO v_events FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_ARRIVED_PICKUP';
  ASSERT v_events = 0, format('caso 5: 1 ciclo nao deve emitir "chegou", veio %s', v_events);

  UPDATE active_tracking SET current_latitude = -25.42846 WHERE order_id = v_order;  -- 2o ciclo

  SELECT count(*) INTO v_events FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_ARRIVED_PICKUP';
  ASSERT v_events = 1, format('caso 5: 2 ciclos dentro de 100 m devem emitir "chegou", veio %s', v_events);
  RAISE NOTICE 'ok: caso 5 (chegou exige 2 ciclos)';
END; $test$;

-- ---------------------------------------------------------------------------
-- Caso 6 - aviso de ENTREGA desligado (D5): o evento fica registrado para
--          auditoria, com status `skipped`, sem job de envio e sem alerta ao
--          cliente. Era exatamente o defeito da 20261122131000, corrigido pela
--          20261128230000 (v_notify_del perdido): sem este teste a regressao
--          volta a passar despercebida.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  v_order uuid;
  v_events integer;
  v_status text;
  v_job uuid;
  v_alert uuid;
BEGIN
  INSERT INTO lalamove_orders (lalamove_id, lalamove_status, pickup_latitude, pickup_longitude,
                               delivery_latitude, delivery_longitude)
  VALUES ('T-GEOTRIG-6', 'PICKED_UP', -25.4284, -49.2733, -25.4480, -49.2380)
  RETURNING id INTO v_order;
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 1, -25.4480, -49.2380), (v_order, 0, -25.4284, -49.2733);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude, next_stop_index)
  VALUES (v_order, gen_random_uuid(), -25.4480, -49.2378, 1);

  SELECT count(*) INTO v_events FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_events = 1, format('caso 6: evento de entrega deve ser registrado, veio %s', v_events);

  SELECT notification_status, job_id INTO v_status, v_job FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_status = 'skipped', format('caso 6: entrega desligada deve ser skipped, veio %s', v_status);
  ASSERT v_job IS NULL, format('caso 6: entrega desligada nao pode enfileirar envio, veio job %s', v_job);

  SELECT alert_id INTO v_alert FROM order_geo_events
   WHERE order_id = v_order AND event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_alert IS NULL, 'caso 6: entrega desligada nao deve gerar alerta na tela';

  RAISE NOTICE 'ok: caso 6 (entrega desligada nao enfileira)';
END; $test$;

-- ---------------------------------------------------------------------------
-- Caso 6b - o mesmo pedido com o aviso de entrega LIGADO. Sem este par, o caso
--           6 passaria mesmo que o trigger nunca enfileirasse nada.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  v_order uuid;
  v_status text;
  v_dedup text;
BEGIN
  INSERT INTO lalamove_orders (lalamove_id, lalamove_status, pickup_latitude, pickup_longitude,
                               delivery_latitude, delivery_longitude, notify_delivery_contact)
  VALUES ('T-GEOTRIG-6B', 'PICKED_UP', -25.4284, -49.2733, -25.4480, -49.2380, true)
  RETURNING id INTO v_order;
  INSERT INTO lalamove_stops (order_id, stop_index, latitude, longitude)
  VALUES (v_order, 1, -25.4480, -49.2380), (v_order, 0, -25.4284, -49.2733);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude, next_stop_index)
  VALUES (v_order, gen_random_uuid(), -25.4480, -49.2378, 1);

  SELECT e.notification_status, j.dedup_key INTO v_status, v_dedup
    FROM order_geo_events e LEFT JOIN job_queue j ON j.id = e.job_id
   WHERE e.order_id = v_order AND e.event_type = 'DRIVER_APPROACHING_DELIVERY';
  ASSERT v_status = 'queued', format('caso 6b: entrega ligada deve enfileirar, veio %s', v_status);
  ASSERT v_dedup LIKE 'geo:%', format('caso 6b: job com chave geo:, veio %s', v_dedup);
  RAISE NOTICE 'ok: caso 6b (entrega ligada enfileira)';
END; $test$;

-- ---------------------------------------------------------------------------
-- Caso 7 - pedido sem coordenada de parada: nenhum evento e nenhuma excecao.
--          Sem ponto de referencia a distancia seria inventada.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  v_order uuid;
  v_events integer;
  v_dist numeric;
BEGIN
  INSERT INTO lalamove_orders (lalamove_id, lalamove_status)
  VALUES ('T-GEOTRIG-7', 'ON_GOING') RETURNING id INTO v_order;

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude)
  VALUES (v_order, gen_random_uuid(), -25.4284, -49.2733);

  SELECT count(*) INTO v_events FROM order_geo_events WHERE order_id = v_order;
  ASSERT v_events = 0, format('caso 7: sem coordenada de parada nao deve emitir, veio %s', v_events);

  SELECT distance_to_next_stop_m INTO v_dist FROM active_tracking WHERE order_id = v_order;
  ASSERT v_dist IS NULL, format('caso 7: sem parada a distancia deve ficar nula, veio %s', v_dist);
  RAISE NOTICE 'ok: caso 7 (sem coordenada nao inventa distancia)';
END; $test$;

-- ---------------------------------------------------------------------------
-- Caso 8 - geometria de rota: ponto sobre o segmento conta como "na rota";
--          ponto a ~1,1 km fica fora (limite padrao 300 m) e acumula desvio.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  v_order uuid;
  v_on boolean;
  v_cycles integer;
BEGIN
  INSERT INTO lalamove_orders (lalamove_id, lalamove_status, pickup_latitude, pickup_longitude)
  VALUES ('T-GEOTRIG-8', 'ON_GOING', -25.4284, -49.2733) RETURNING id INTO v_order;

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude, expected_route)
  VALUES (v_order, gen_random_uuid(), -25.4384, -49.2733,
          '[{"lat":-25.4284,"lng":-49.2733},{"lat":-25.4484,"lng":-49.2733}]'::jsonb);

  SELECT is_on_route, off_route_cycles INTO v_on, v_cycles
    FROM active_tracking WHERE order_id = v_order;
  ASSERT v_on IS NOT NULL, 'caso 8: is_on_route deve ser calculado quando ha rota';
  ASSERT v_on = true, 'caso 8: ponto sobre a rota deve estar "na rota"';
  ASSERT v_cycles = 0, format('caso 8: ponto sobre a rota nao deve contar desvio, veio %s', v_cycles);

  UPDATE active_tracking SET current_longitude = -49.2850 WHERE order_id = v_order;   -- ~1,1 km
  SELECT is_on_route, off_route_cycles INTO v_on, v_cycles
    FROM active_tracking WHERE order_id = v_order;
  ASSERT v_on = false, 'caso 8: ponto a 1,1 km deve ficar fora da rota';
  ASSERT v_cycles = 1, format('caso 8: desvio deve acumular 1 ciclo, veio %s', v_cycles);
  RAISE NOTICE 'ok: caso 8 (geometria de rota e desvio)';
END; $test$;