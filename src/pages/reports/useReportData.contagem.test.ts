// "Entregas por Dia" e "Taxa de Conclusão" ficaram zeradas de 05/12 a 31/12/2026: o laco
// que somava o dia saiu junto com a correcao do tempo medio (#777).
import { describe, it, expect } from 'vitest';
import { acumularContagemDiaria } from './contagemDiaria';
import type { DailyStats } from './useReportData';

const dia = (date: string): DailyStats => ({ date, deliveries: 0, completed: 0, cancelled: 0, avgTime: 0 });

describe('contagem de entregas por dia', () => {
  it('soma total, concluidas e canceladas no dia do pedido', () => {
    const mapa = new Map([['2026-12-01', dia('01/12')], ['2026-12-02', dia('02/12')]]);
    acumularContagemDiaria(
      [
        { created_at: '2026-12-01T15:00:00Z', status: 'COMPLETED' },
        { created_at: '2026-12-01T16:00:00Z', status: 'CANCELLED' },
        { created_at: '2026-12-01T17:00:00Z', status: 'PENDING' },
        { created_at: '2026-12-02T15:00:00Z', status: 'COMPLETED' },
        { created_at: '2026-11-20T15:00:00Z', status: 'COMPLETED' },
      ],
      mapa,
    );
    expect(mapa.get('2026-12-01')).toMatchObject({ deliveries: 3, completed: 1, cancelled: 1 });
    expect(mapa.get('2026-12-02')).toMatchObject({ deliveries: 1, completed: 1, cancelled: 0 });
  });
});
