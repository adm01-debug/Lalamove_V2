import { describe, expect, it } from 'vitest';
import { buildDriverStats, participacao } from '../driverStats';
import type { Driver } from '@/types';

const agora = new Date('2026-12-15T12:00:00.000Z').getTime();
const diasAtras = (n: number) => new Date(agora - n * 24 * 60 * 60 * 1000);

const motorista = (over: Partial<Driver>): Driver =>
  ({
    id: 'd',
    lalamoveId: 'L',
    name: 'Motorista',
    phone: '11999999999',
    vehicleType: 'MOTORCYCLE',
    vehiclePlate: 'ABC1D23',
    riskScore: 0,
    status: 'APPROVED',
    totalDeliveries: 0,
    completedDeliveries: 0,
    rating: 5,
    incidents: [],
    lastActiveAt: diasAtras(1),
    createdAt: diasAtras(1),
    ...over,
  }) as Driver;

describe('buildDriverStats (item 732)', () => {
  it('conta cada status sem somar BLACKLIST em aprovados', () => {
    const stats = buildDriverStats(
      [
        motorista({ status: 'APPROVED' }),
        motorista({ status: 'PENDING_APPROVAL' }),
        motorista({ status: 'BLOCKED' }),
        motorista({ status: 'BLACKLIST' }),
        motorista({ status: 'WHITELIST' }),
      ],
      agora,
    );

    expect(stats.total).toBe(5);
    expect(stats.approved).toBe(1);
    expect(stats.pending).toBe(1);
    expect(stats.blocked).toBe(2);
  });

  it('conta como recente apenas quem foi cadastrado nos ultimos 30 dias', () => {
    const stats = buildDriverStats(
      [
        motorista({ createdAt: diasAtras(0) }),
        motorista({ createdAt: diasAtras(29) }),
        motorista({ createdAt: diasAtras(31) }),
        motorista({ createdAt: diasAtras(400) }),
      ],
      agora,
    );

    expect(stats.recent30d).toBe(2);
  });

  it('nao inventa recente quando a data e invalida e lida com lista vazia', () => {
    const invalido = buildDriverStats(
      [motorista({ createdAt: 'nao-e-data' as unknown as Date })],
      agora,
    );
    expect(invalido.recent30d).toBe(0);

    const vazio = buildDriverStats(undefined, agora);
    expect(vazio).toEqual({ total: 0, approved: 0, pending: 0, blocked: 0, recent30d: 0 });
  });
});

describe('participacao', () => {
  it('devolve nulo sem total e arredonda a fatia', () => {
    expect(participacao(3, 0)).toBeNull();
    expect(participacao(1, 3)).toBe(33);
    expect(participacao(2, 2)).toBe(100);
  });
});