import { describe, it, expect } from 'vitest';
import { pedidoNoPrazo, calcularPontualidade, calcularPontualidadeDecimal } from '@/lib/pontualidade';

const base = { status: 'COMPLETED' };

describe('pontualidade', () => {
  it('ignora pedido sem prazo registrado (não conta como pontual nem como atrasado)', () => {
    const pedidos = [
      ...Array.from({ length: 4 }, () => ({
        ...base,
        status: 'COMPLETED',
        estimated_delivery: '2026-01-01T10:00:00Z',
        actual_delivery: '2026-01-01T09:00:00Z',
      })),
      ...Array.from({ length: 2 }, () => ({
        ...base,
        status: 'COMPLETED',
        estimated_delivery: '2026-01-01T10:00:00Z',
        actual_delivery: '2026-01-01T11:00:00Z',
      })),
      ...Array.from({ length: 4 }, () => ({
        ...base,
        status: 'COMPLETED',
        estimated_delivery: null,
        actual_delivery: '2026-01-01T09:00:00Z',
      })),
    ];
    const r = calcularPontualidade(pedidos);
    expect(r.mensuraveis).toBe(6);
    expect(r.noPrazo).toBe(4);
    expect(r.semPrazo).toBe(4);
    expect(r.taxa).toBe(67);
  });

  it('pedido sem prazo não é mensurável', () => {
    expect(pedidoNoPrazo({ ...base, estimated_delivery: null, actual_delivery: null })).toBe(null);
  });

  it('quando nada é mensurável a taxa é nula, não 100%', () => {
    const r = calcularPontualidade([
      { ...base, estimated_delivery: null, actual_delivery: '2026-01-01T09:00:00Z' },
    ]);
    expect(r.taxa).toBe(null);
  });

  it('formato com uma casa decimal usado nos gráficos', () => {
    const t = calcularPontualidadeDecimal([
      { ...base, estimated_delivery: '2026-01-01T10:00:00Z', actual_delivery: '2026-01-01T09:00:00Z' },
      { ...base, estimated_delivery: '2026-01-01T10:00:00Z', actual_delivery: '2026-01-01T11:00:00Z' },
    ]);
    expect(t).toBe(50);
  });
});
