INSERT INTO public.lalamove_orders (status, created_at, scheduled_at, actual_delivery, estimated_delivery) VALUES
  -- 17:20 UTC = 14:20 em Brasilia, no prazo
  ('COMPLETED',  '2026-12-30 15:00+00', '2026-12-30 16:30+00', '2026-12-30 17:20+00', '2026-12-30 17:30+00'),
  -- 02:10 UTC do dia 31 = 23:10 do dia 30, atrasada
  ('COMPLETED',  '2026-12-30 15:00+00', '2026-12-31 01:00+00', '2026-12-31 02:10+00', '2026-12-31 02:00+00'),
  ('DELIVERING', '2026-12-30 15:00+00', NULL, NULL, '2026-12-30 18:05+00'),
  ('ON_GOING',   '2026-12-30 15:00+00', NULL, NULL, '2026-12-30 23:00+00'),
  ('CANCELLED',  '2026-12-30 15:00+00', NULL, NULL, NULL);

DO $$
DECLARE r record;
BEGIN
  SELECT * INTO r FROM public.get_sla_metrics('2026-12-30 03:00+00', '2026-12-30 18:00+00');
  IF r.hourly_stats <> '[{"hour":"14:00","completed":1,"onTime":1},{"hour":"23:00","completed":1,"onTime":0}]'::jsonb THEN
    RAISE EXCEPTION 'FALHOU: hora fora do horario de Brasilia: %', r.hourly_stats;
  END IF;
  IF r.total_active <> 2 OR r.at_risk <> 1 THEN
    RAISE EXCEPTION 'FALHOU: "Em entrega" fora da conta: ativos=%, em risco=%', r.total_active, r.at_risk;
  END IF;
  IF r.total_orders <> 5 OR r.on_time <> 1 OR r.late <> 1 THEN
    RAISE EXCEPTION 'FALHOU: totais mudaram: pedidos=%, no prazo=%, atrasados=%', r.total_orders, r.on_time, r.late;
  END IF;
  IF has_function_privilege('anon', 'public.get_sla_metrics(timestamptz,timestamptz)', 'EXECUTE')
     OR NOT has_function_privilege('authenticated', 'public.get_sla_metrics(timestamptz,timestamptz)', 'EXECUTE') THEN
    RAISE EXCEPTION 'FALHOU: privilegios de get_sla_metrics mudaram';
  END IF;
  RAISE NOTICE 'ok: SLA em hora de Brasilia e com "Em entrega"';
END $$;
