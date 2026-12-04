import { describe, expect, it } from 'vitest';
import { normalizeStoppedPair, type AlertSettings } from '@/hooks/useAlertSettings';

const base: AlertSettings = {
  stopped_alert_enabled: true,
  stopped_alert_minutes: 5,
  stopped_critical_minutes: 10,
  off_route_alert_enabled: true,
  late_delivery_alert_enabled: true,
  late_delivery_minutes: 15,
};

describe('normalizeStoppedPair (etapa 265)', () => {
  it('empurra o critico para acima do aviso quando o aviso sobe', () => {
    const next = normalizeStoppedPair(base, 'stopped_alert_minutes', 20);
    expect(next.stopped_alert_minutes).toBe(20);
    expect(next.stopped_critical_minutes).toBe(21);
  });

  it('mantem o critico quando o aviso continua abaixo dele', () => {
    const next = normalizeStoppedPair(base, 'stopped_alert_minutes', 7);
    expect(next.stopped_critical_minutes).toBe(10);
  });

  it('puxa o aviso para baixo do critico quando o critico desce', () => {
    const next = normalizeStoppedPair(base, 'stopped_critical_minutes', 3);
    expect(next.stopped_critical_minutes).toBe(3);
    expect(next.stopped_alert_minutes).toBe(2);
  });

  it('nao mexe em outros campos', () => {
    const next = normalizeStoppedPair(base, 'late_delivery_minutes', 30);
    expect(next.late_delivery_minutes).toBe(30);
    expect(next.stopped_critical_minutes).toBe(10);
    expect(next.stopped_alert_minutes).toBe(5);
  });
});
