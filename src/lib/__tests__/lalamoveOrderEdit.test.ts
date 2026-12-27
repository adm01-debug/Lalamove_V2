import { describe, it, expect } from 'vitest';
import {
  evaluateOrderOperation,
  isTerminalStatus,
  normalizeOrderStatus,
  validatePriorityFee,
  validateEditOrderStops,
  buildEditOrderStopsPatch,
  MAX_PRIORITY_FEE_BRL,
  type EditableStop,
} from '../lalamoveOrderEdit';
import { TELEFONE_RESTRITO } from '../telefoneRestrito';

describe('normalizeOrderStatus', () => {
  it('mapeia aliases legados para o enum canônico', () => {
    expect(normalizeOrderStatus('PENDING')).toBe('ASSIGNING_DRIVER');
    expect(normalizeOrderStatus('MATCHED')).toBe('ON_GOING');
    expect(normalizeOrderStatus('cancelled')).toBe('CANCELED');
  });

  it('devolve null para valores desconhecidos', () => {
    expect(normalizeOrderStatus('FOO')).toBeNull();
    expect(normalizeOrderStatus(null)).toBeNull();
  });
});

describe('isTerminalStatus', () => {
  it.each(['COMPLETED', 'CANCELLED', 'REJECTED', 'EXPIRED'])('%s é terminal', (s) => {
    expect(isTerminalStatus(s)).toBe(true);
  });

  it('ON_GOING não é terminal', () => {
    expect(isTerminalStatus('ON_GOING')).toBe(false);
  });
});

describe('evaluateOrderOperation — edit', () => {
  it('bloqueia edição durante ASSIGNING_DRIVER com ERR_ORDER_EDIT', () => {
    const v = evaluateOrderOperation('edit', { status: 'ASSIGNING_DRIVER' });
    expect(v.allowed).toBe(false);
    expect(v.expectedError).toBe('ERR_ORDER_EDIT');
  });

  it('libera edição com motorista atribuído antes da coleta', () => {
    expect(evaluateOrderOperation('edit', { status: 'ON_GOING', driverId: 'd1' }).allowed).toBe(true);
  });

  it('bloqueia edição após a coleta', () => {
    const v = evaluateOrderOperation('edit', { status: 'PICKED_UP', driverId: 'd1' });
    expect(v.allowed).toBe(false);
    expect(v.expectedError).toBe('ERR_ORDER_EDIT');
  });

  it('bloqueia em estado terminal', () => {
    expect(evaluateOrderOperation('edit', { status: 'COMPLETED' }).allowed).toBe(false);
  });
});

describe('evaluateOrderOperation — cancel', () => {
  it('permite cancelar enquanto procura motorista', () => {
    expect(evaluateOrderOperation('cancel', { status: 'PENDING' }).allowed).toBe(true);
  });

  it('bloqueia cancelamento após a coleta com ERR_CANCELLATION', () => {
    const v = evaluateOrderOperation('cancel', { status: 'DELIVERING', driverId: 'd1' });
    expect(v.allowed).toBe(false);
    expect(v.expectedError).toBe('ERR_CANCELLATION');
  });
});

describe('evaluateOrderOperation — priorityFee e changeDriver', () => {
  it('permite bônus antes da coleta', () => {
    expect(evaluateOrderOperation('priorityFee', { status: 'ASSIGNING_DRIVER' }).allowed).toBe(true);
  });

  it('bloqueia bônus depois que um motorista aceitou (ERR_INVALID_ORDER_STATUS)', () => {
    const v = evaluateOrderOperation('priorityFee', { status: 'ON_GOING', driverId: 'd1' });
    expect(v.allowed).toBe(false);
    expect(v.expectedError).toBe('ERR_INVALID_ORDER_STATUS');
    expect(evaluateOrderOperation('priorityFee', { status: 'PICKED_UP' }).expectedError).toBe(
      'ERR_INVALID_ORDER_STATUS',
    );
  });

  it('troca de motorista só 15 min após o aceite (ERR_CHANGE_DRIVER)', () => {
    const now = new Date('2026-12-08T12:00:00Z');
    const cedo = evaluateOrderOperation('changeDriver', {
      status: 'ON_GOING',
      driverId: 'd1',
      driverMatchedAt: '2026-12-08T11:50:00Z',
      now,
    });
    expect(cedo.allowed).toBe(false);
    expect(cedo.expectedError).toBe('ERR_CHANGE_DRIVER');
    expect(cedo.reason).toContain('faltam 5 min');
    const ok = evaluateOrderOperation('changeDriver', {
      status: 'ON_GOING',
      driverId: 'd1',
      driverMatchedAt: '2026-12-08T11:45:00Z',
      now,
    });
    expect(ok.allowed).toBe(true);
  });

  it('troca de motorista bloqueada após a coleta', () => {
    const v = evaluateOrderOperation('changeDriver', { status: 'PICKED_UP', driverId: 'd1' });
    expect(v.allowed).toBe(false);
    expect(v.expectedError).toBe('ERR_CHANGE_DRIVER');
  });

  it('exige motorista para troca (errata: driverId vazio)', () => {
    expect(evaluateOrderOperation('changeDriver', { status: 'ON_GOING', driverId: '' }).allowed).toBe(
      false,
    );
    expect(evaluateOrderOperation('changeDriver', { status: 'ON_GOING', driverId: 'd1' }).allowed).toBe(
      true,
    );
  });

  it('status desconhecido bloqueia tudo', () => {
    expect(evaluateOrderOperation('cancel', { status: 'XPTO' }).allowed).toBe(false);
  });
});

describe('validatePriorityFee', () => {
  it('aceita incremento válido com vírgula decimal', () => {
    expect(validatePriorityFee('12,50', 10)).toEqual({ valid: true, amount: 12.5, error: null });
  });

  it('recusa valores não numéricos ou <= 0', () => {
    expect(validatePriorityFee('abc').valid).toBe(false);
    expect(validatePriorityFee('0').valid).toBe(false);
  });

  it('recusa valor menor ou igual ao bônus atual', () => {
    expect(validatePriorityFee('10', 10).valid).toBe(false);
    expect(validatePriorityFee('9', 10).error).toContain('só pode ser aumentado');
  });

  it('respeita o teto de R$ 500', () => {
    expect(validatePriorityFee(String(MAX_PRIORITY_FEE_BRL + 1)).valid).toBe(false);
    expect(validatePriorityFee(String(MAX_PRIORITY_FEE_BRL)).valid).toBe(true);
  });
});

describe('validateEditOrderStops', () => {
  const stops: EditableStop[] = [
    { stopIndex: 0, stopId: 'a', address: 'Rua A, 100 - Centro', contactName: 'Ana', contactPhone: '11987654321', remarks: '' },
    { stopIndex: 1, stopId: 'b', address: 'Rua B, 200 - Vila', contactName: 'Bruno', contactPhone: '21987654321', remarks: '' },
  ];

  it('recusa quando nada mudou', () => {
    const v = validateEditOrderStops(stops, stops.map((s) => ({ ...s })));
    expect(v.valid).toBe(false);
    expect(v.error).toContain('Nada foi alterado');
  });

  it('aceita e devolve so as paradas alteradas', () => {
    const edited = stops.map((s) => ({ ...s }));
    edited[1].address = 'Rua B, 250 - Vila';
    const v = validateEditOrderStops(stops, edited);
    expect(v).toEqual({ valid: true, error: null, changedIndexes: [1] });
  });

  it('aceita a mascara de telefone intocada, mas nao digitada por cima de um numero', () => {
    const mascaradas = stops.map((s) => ({ ...s, contactPhone: TELEFONE_RESTRITO }));
    const edited = mascaradas.map((s) => ({ ...s }));
    edited[1].address = 'Rua B, 250 - Vila';
    expect(validateEditOrderStops(mascaradas, edited)).toEqual({ valid: true, error: null, changedIndexes: [1] });
    expect(buildEditOrderStopsPatch(edited)[0].phone).toBe(TELEFONE_RESTRITO);

    const trocada = stops.map((s) => ({ ...s, contactPhone: TELEFONE_RESTRITO }));
    expect(validateEditOrderStops(stops, trocada).valid).toBe(false);
  });

  it('recusa telefone sem DDD', () => {
    const edited = stops.map((s) => ({ ...s }));
    edited[0].contactPhone = '987654321';
    const v = validateEditOrderStops(stops, edited);
    expect(v.valid).toBe(false);
    expect(v.error).toContain('telefone');
  });

  it('recusa endereço curto demais', () => {
    const edited = stops.map((s) => ({ ...s }));
    edited[0].address = 'Rua A';
    const v = validateEditOrderStops(stops, edited);
    expect(v.valid).toBe(false);
    expect(v.error).toContain('endere');
  });
});

describe('buildEditOrderStopsPatch', () => {
  it('monta o payload da v3 em ordem, com trim e stopId preservado', () => {
    const patch = buildEditOrderStopsPatch([
      { stopIndex: 1, stopId: 'b', address: ' Rua B, 200 ', contactName: ' Bruno ', contactPhone: ' 21987654321 ', remarks: ' campainha ' },
      { stopIndex: 0, stopId: null, address: 'Rua A, 100', contactName: 'Ana', contactPhone: '11987654321', remarks: '' },
    ]);
    expect(patch).toEqual([
      { stopIndex: 0, stopId: null, address: 'Rua A, 100', name: 'Ana', phone: '11987654321', remarks: '' },
      { stopIndex: 1, stopId: 'b', address: 'Rua B, 200', name: 'Bruno', phone: '21987654321', remarks: 'campainha' },
    ]);
  });
});
