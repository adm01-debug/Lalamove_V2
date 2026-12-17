-- Caso 8 de `geo_trigger.test.sql` (removido na etapa 225, #777): geometria de
-- rota e acumulo de desvio. Os demais casos daquele arquivo voltaram como
-- cenarios 14, 15, 24, 25 e 26 de 02_scenarios.sql; este ficou sem cobertura.
--
-- Recuperado da versao anterior a `da1faa359`, com o fixture do harness atual.
-- Os cenarios rodam como superusuario, entao ele pode usar ids fixos e limpar
-- o proprio rastro (mesmo padrao dos cenarios 24-26).

\set ON_ERROR_STOP on

-- ---------------------------------------------------------------------------
-- Ponto sobre o segmento conta como "na rota"; ponto a ~1,1 km fica fora
-- (limite padrao off_route_threshold_m = 300) e acumula 1 ciclo de desvio.
-- ---------------------------------------------------------------------------
DO $test$
DECLARE
  v_order uuid := '77777777-0000-4000-8000-000000000040';
  v_on boolean;
  v_cycles integer;
  v_dist_route numeric;
BEGIN
  DELETE FROM active_tracking WHERE order_id = v_order;
  DELETE FROM order_geo_events WHERE order_id = v_order;
  DELETE FROM alerts WHERE order_id = v_order;
  DELETE FROM lalamove_stops WHERE order_id = v_order;
  DELETE FROM lalamove_orders WHERE id = v_order;

  INSERT INTO lalamove_orders (id, lalamove_id, lalamove_status, status, pickup_latitude, pickup_longitude)
  VALUES (v_order, 'LM-ROTA-40', 'ON_GOING', 'ON_GOING', -25.4284, -49.2733);

  INSERT INTO active_tracking (order_id, driver_id, current_latitude, current_longitude,
      tracking_status, expected_route)
  VALUES (v_order, '77777777-1111-4000-8000-000000000040', -25.4384, -49.2733, 'ACTIVE',
          '[{"lat":-25.4284,"lng":-49.2733},{"lat":-25.4484,"lng":-49.2733}]'::jsonb);

  SELECT is_on_route, off_route_cycles, distance_to_route_m INTO v_on, v_cycles, v_dist_route
    FROM active_tracking WHERE order_id = v_order;
  ASSERT v_on IS NOT NULL, 'caso 8: is_on_route deve ser calculado quando ha rota';
  ASSERT v_on = true, format('caso 8: ponto sobre a rota deve estar "na rota", distancia %s m', v_dist_route);
  ASSERT v_cycles = 0, format('caso 8: ponto sobre a rota nao deve contar desvio, veio %s', v_cycles);

  -- ~1,1 km a oeste do segmento: fora do limite de 300 m.
  UPDATE active_tracking SET current_longitude = -49.2850 WHERE order_id = v_order;

  SELECT is_on_route, off_route_cycles INTO v_on, v_cycles
    FROM active_tracking WHERE order_id = v_order;
  ASSERT v_on = false, 'caso 8: ponto a 1,1 km do segmento deve ficar fora da rota';
  ASSERT v_cycles = 1, format('caso 8: desvio deve acumular 1 ciclo, veio %s', v_cycles);

  RAISE NOTICE 'caso 8: geometria de rota e desvio OK';
END; $test$;