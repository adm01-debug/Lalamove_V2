import { describe, it, expect } from 'vitest';
import { mapAlertSettings, defaultAlertSettings } from './useAlertSettings';

const linha = (
  alert_type: string,
  channel: string,
  is_enabled: boolean,
  config: Record<string, unknown> = {},
) => ({ alert_type, channel, is_enabled, config });

describe('mapAlertSettings', () => {
  it('le a regra da linha in_app', () => {
    const s = mapAlertSettings([
      linha('DRIVER_STOPPED', 'in_app', false, { warning_minutes: 7, critical_minutes: 12 }),
      linha('ROUTE_DEVIATION', 'in_app', false),
      linha('LATE_DELIVERY', 'in_app', false, { threshold_minutes: 20 }),
    ]);
    expect(s.stopped_alert_enabled).toBe(false);
    expect(s.stopped_alert_minutes).toBe(7);
    expect(s.stopped_critical_minutes).toBe(12);
    expect(s.off_route_alert_enabled).toBe(false);
    expect(s.late_delivery_alert_enabled).toBe(false);
    expect(s.late_delivery_minutes).toBe(20);
  });

  // Causa raiz da etapa 033: a ultima linha do tipo vencia e a ordem nao e garantida.
  it('linha de outro canal nao sobrescreve a regra, em nenhuma ordem', () => {
    const regra = linha('DRIVER_STOPPED', 'in_app', false);
    const email = linha('DRIVER_STOPPED', 'email', true);
    for (const ordem of [[regra, email], [email, regra]]) {
      expect(mapAlertSettings(ordem).stopped_alert_enabled).toBe(false);
    }
  });

  it('tipo que so tem linhas de envio nao vira regra (mantem o padrao)', () => {
    const s = mapAlertSettings([
      linha('LATE_DELIVERY', 'email', false, { threshold_minutes: 60 }),
      linha('LATE_DELIVERY', 'whatsapp', false),
    ]);
    expect(s.late_delivery_alert_enabled).toBe(defaultAlertSettings.late_delivery_alert_enabled);
    expect(s.late_delivery_minutes).toBe(defaultAlertSettings.late_delivery_minutes);
  });

  it('lista vazia devolve os padroes', () => {
    expect(mapAlertSettings([])).toEqual(defaultAlertSettings);
  });

  it('config ausente cai nos limites de fabrica', () => {
    const s = mapAlertSettings([{ alert_type: 'DRIVER_STOPPED', channel: 'in_app', is_enabled: true }]);
    expect(s.stopped_alert_minutes).toBe(5);
    expect(s.stopped_critical_minutes).toBe(10);
  });
});
