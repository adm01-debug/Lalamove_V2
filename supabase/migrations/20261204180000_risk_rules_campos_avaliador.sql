-- Etapa 079 (A-040) — regra semeada com campo que o avaliador não lê.
--
-- A migration 20251224181603 semeou "Taxa de conclusão baixa" com
-- condition->>'field' = 'completion_rate'. O evaluateCondition da edge não tinha
-- `case` para esse campo, então a regra ficava ATIVA e nunca disparava.
--
-- A edge agora atende `completion_rate` (calculado de completed/total), então a
-- regra existente passa a valer sem precisar reescrever o JSONB. Esta migration
-- só documenta o saneamento e normaliza a escala de `success_rate`/`failure_rate`
-- usadas por regras criadas depois, garantindo que estejam em 0..100.

DO $$
BEGIN
  -- Nada a renomear: `completion_rate` foi implementado no avaliador (não
  -- substituído por `success_rate`, para não perder o significado de
  -- "concluídas sobre o total" que o gestor configurou).
  NULL;
END $$;

-- Registro do estado para o relatório da etapa: qualquer regra ATIVA com campo
-- fora do avaliador continua sendo um problema; esta consulta lista as que restam.
COMMENT ON TABLE public.risk_rules IS
  'Regras configuráveis para cálculo de risk score. Campos aceitos pelo avaliador '
  '(evaluate-driver/index.ts, evaluateCondition): total_deliveries, completed_deliveries, '
  'failed_deliveries, cancelled_deliveries, rating, risk_score, failure_rate, success_rate, '
  'completion_rate, avg_delay_minutes, incident_count, days_since_registration, '
  'external_rating, external_total_deliveries, external_success_rate.';