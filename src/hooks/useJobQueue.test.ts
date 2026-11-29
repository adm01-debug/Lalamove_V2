import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  avgProcessingSeconds,
  oldestPendingAgeMinutes,
  countByStatus,
  EMPTY_STATISTICS,
  type QueueJobRow,
} from '@/hooks/useJobQueue';

const job = (o: Partial<QueueJobRow>): QueueJobRow => ({
  status: 'COMPLETED',
  created_at: '2026-11-29T10:00:00Z',
  started_at: null,
  completed_at: null,
  ...o,
});

describe('avgProcessingSeconds (A-043)', () => {
  it('devolve 0 quando nao ha job completado - nunca inventa 2s', () => {
    expect(avgProcessingSeconds([])).toBe(0);
    expect(EMPTY_STATISTICS.avgProcessingTimeSeconds).toBe(0);
    expect(avgProcessingSeconds([job({ status: 'PENDING' })])).toBe(0);
  });

  it('calcula a media real entre started_at e completed_at', () => {
    const rows = [
      job({ started_at: '2026-11-29T10:00:00Z', completed_at: '2026-11-29T10:00:04Z' }), // 4s
      job({ started_at: '2026-11-29T11:00:00Z', completed_at: '2026-11-29T11:00:00Z' }), // 0s
    ];
    expect(avgProcessingSeconds(rows)).toBe(2);
  });

  it('ignora job sem started_at ou com duracao negativa', () => {
    const rows = [
      job({ started_at: null, completed_at: '2026-11-29T10:00:05Z' }),
      job({ started_at: '2026-11-29T10:00:10Z', completed_at: '2026-11-29T10:00:05Z' }),
      job({ started_at: '2026-11-29T10:00:00Z', completed_at: '2026-11-29T10:00:06Z' }),
    ];
    expect(avgProcessingSeconds(rows)).toBe(6);
  });
});

describe('oldestPendingAgeMinutes', () => {
  const now = new Date('2026-11-29T12:00:00Z');

  it('mede a idade do PENDING mais antigo', () => {
    const rows = [
      job({ status: 'PENDING', created_at: '2026-11-29T11:30:00Z' }),
      job({ status: 'PENDING', created_at: '2026-11-29T09:00:00Z' }),
      job({ status: 'COMPLETED', created_at: '2026-11-29T01:00:00Z' }),
    ];
    expect(oldestPendingAgeMinutes(rows, now)).toBe(180);
  });

  it('devolve 0 sem PENDING (e nao conta COMPLETED)', () => {
    expect(oldestPendingAgeMinutes([job({ status: 'COMPLETED' })], now)).toBe(0);
    expect(oldestPendingAgeMinutes([], now)).toBe(0);
  });
});

describe('countByStatus', () => {
  it('conta cada status separadamente - PROCESSING deixou de ser zero fixo', () => {
    const rows = [
      job({ status: 'PROCESSING' }),
      job({ status: 'PROCESSING' }),
      job({ status: 'PENDING' }),
      job({ status: 'FAILED' }),
    ];
    expect(countByStatus(rows)).toEqual({ PROCESSING: 2, PENDING: 1, FAILED: 1 });
  });
});

describe('fonte dos dados e a fila real', () => {
  const hook = readFileSync(resolve(__dirname, 'useJobQueue.ts'), 'utf-8');

  it('le job_queue, nao apenas os proxies legados', () => {
    expect(hook).toContain("from('job_queue')");
  });

  it('nao tem mais os numeros fixos que mascaravam a fila', () => {
    expect(hook).not.toContain('totalProcessing: 0, //');
    expect(hook).not.toContain('avgProcessingTimeSeconds: 2');
  });

  it('estatistica devolve zero explicito quando a leitura falha', () => {
    const stats = hook.slice(hook.indexOf('export const useQueueStatistics'));
    expect(stats).toContain('...EMPTY_STATISTICS');
  });
});