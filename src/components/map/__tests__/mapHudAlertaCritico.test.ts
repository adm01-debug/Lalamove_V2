import { describe, expect, it } from 'vitest';
import { montarAlertaManual, TIPO_ALERTA_MANUAL } from '../mapHudAlertaCritico';

const base = {
  driver: { name: 'João Silva' },
  order: { lalamove_id: 'L-1', internal_order_id: 'PED-42' },
  current_latitude: -23.55,
  current_longitude: -46.63,
} as never;

describe('botão de alerta crítico do MapHUD (item derivado do 734)', () => {
  it('monta alerta CRITICAL com tipo aceito pelo enum e o motivo do operador', () => {
    const a = montarAlertaManual(base, '  Motorista parado em local inseguro  ', new Date('2026-12-19T10:00:00Z'));
    expect(a.type).toBe(TIPO_ALERTA_MANUAL);
    expect(a.severity).toBe('CRITICAL');
    expect(a.title).toContain('PED-42');
    expect(a.message).toContain('João Silva');
    expect(a.message).toContain('Motorista parado em local inseguro');
    expect(a.metadata).toEqual({
      origem: 'MapHUD',
      motivo: 'Motorista parado em local inseguro',
      disparado_em: '2026-12-19T10:00:00.000Z',
      lat: -23.55,
      lng: -46.63,
    });
  });

  it('sem motivo e sem nome do motorista ainda gera mensagem utilizável', () => {
    const a = montarAlertaManual(
      { driver: undefined, order: { lalamove_id: 'L-9' }, current_latitude: 0, current_longitude: 0 } as never,
      '   ',
    );
    expect(a.message).toContain('Motorista');
    expect(a.message).toContain('L-9');
    expect(a.message).toContain('alerta crítico disparado manualmente');
    expect(a.metadata.motivo).toBeNull();
  });
});
