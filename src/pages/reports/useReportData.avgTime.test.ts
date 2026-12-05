// Etapa 251 (M-127): "Tempo Médio (min)" no CSV saia 0 em todos os dias.
import { describe, it, expect } from 'vitest';
import { acumularAvgTimeDiario, type DailyStats } from './useReportData';

const dia = (date: string): DailyStats => ({ date, deliveries: 0, completed: 0, cancelled: 0, avgTime: 0 });

describe('etapa 251 — tempo medio por dia', () => {
  it('preenche avgTime do dia com a media dos pedidos daquele dia', () => {
    const mapa = new Map<string, DailyStats>([['2026-12-01', dia('2026-12-01')], ['2026-12-02', dia('2026-12-02')]]);
    acumularAvgTimeDiario(
      [
        { created_at: '2026-12-01T10:00:00Z', scheduled_at: '2026-12-01T10:00:00Z', actual_delivery: '2026-12-01T10:30:00Z' },
        { created_at: '2026-12-01T14:00:00Z', scheduled_at: '2026-12-01T14:00:00Z', actual_delivery: '2026-12-01T15:10:00Z' },
        { created_at: '2026-12-02T09:00:00Z', scheduled_at: '2026-12-02T09:00:00Z', actual_delivery: '2026-12-02T09:40:00Z' },
      ],
      mapa,
    );
    expect(mapa.get('2026-12-01')!.avgTime).toBe(50); // (30 + 70) / 2
    expect(mapa.get('2026-12-02')!.avgTime).toBe(40); // nao herda a media do periodo
  });

  it('ignora pedido sem duracao mensuravel em vez de contar como zero', () => {
    const mapa = new Map<string, DailyStats>([['2026-12-01', dia('2026-12-01')]]);
    acumularAvgTimeDiario(
      [
        { created_at: '2026-12-01T10:00:00Z', scheduled_at: '2026-12-01T10:00:00Z', actual_delivery: '2026-12-01T10:20:00Z' },
        { created_at: '2026-12-01T11:00:00Z', scheduled_at: null, actual_delivery: null },
      ],
      mapa,
    );
    expect(mapa.get('2026-12-01')!.avgTime).toBe(20);
  });

  it('dia sem nenhuma entrega mensuravel continua 0 (sem dado)', () => {
    const mapa = new Map<string, DailyStats>([['2026-12-01', dia('2026-12-01')]]);
    acumularAvgTimeDiario([{ created_at: '2026-12-01T10:00:00Z', scheduled_at: null }], mapa);
    expect(mapa.get('2026-12-01')!.avgTime).toBe(0);
  });
});
