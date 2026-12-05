// Etapa 252 (M-128): "Ultimas 24 horas" eram os 24 registros mais recentes e o
// grafico somava request_count enquanto os KPIs contavam linhas.
import { describe, it, expect } from 'vitest';
import { bucketsPorHora, requestsDaLinha, JANELA_HORAS } from '../rateLimitChart';

const agora = new Date('2026-12-10T15:30:00-03:00');
const emMin = (min: number) => new Date(agora.getTime() + min * 60000).toISOString();

describe('etapa 252 — janela real de 24h em buckets horarios', () => {
  it('gera 24 buckets, do mais antigo para o mais recente, com hora vazia em zero', () => {
    const buckets = bucketsPorHora([], agora);
    expect(buckets).toHaveLength(JANELA_HORAS);
    expect(buckets.every((b) => b.requests === 0 && b.blocked === 0)).toBe(true);
    // ultimo bucket = hora corrente (15h de Sao Paulo)
    expect(buckets[buckets.length - 1].label).toBe('10/12 15:00');
    expect(buckets[0].label).toBe('09/12 16:00');
  });

  it('soma request_count em vez de contar linhas', () => {
    const buckets = bucketsPorHora(
      [
        { created_at: emMin(-10), request_count: 7 },
        { created_at: emMin(-20), request_count: 3 },
        { created_at: emMin(-90), request_count: 1 },
      ],
      agora,
    );
    const ultima = buckets[buckets.length - 1];
    expect(ultima.requests).toBe(10); // 2 linhas, 10 requisicoes
    const anterior = buckets[buckets.length - 2];
    expect(anterior.requests).toBe(1);
  });

  it('descarta linha fora da janela de 24 horas', () => {
    const buckets = bucketsPorHora([{ created_at: emMin(-25 * 60), request_count: 99 }], agora);
    expect(buckets.reduce((a, b) => a + b.requests, 0)).toBe(0);
  });

  it('separa bloqueadas somando request_count', () => {
    const buckets = bucketsPorHora(
      [
        { created_at: emMin(-5), request_count: 4, blocked: true },
        { created_at: emMin(-6), request_count: 3, blocked: false },
      ],
      agora,
    );
    expect(buckets[buckets.length - 1].blocked).toBe(4);
  });

  it('request_count nulo ou invalido conta como 1 (piso do schema)', () => {
    expect(requestsDaLinha({ created_at: emMin(0), request_count: null })).toBe(1);
    expect(requestsDaLinha({ created_at: emMin(0), request_count: -3 })).toBe(1);
    expect(requestsDaLinha({ created_at: emMin(0), request_count: 12 })).toBe(12);
  });
});
