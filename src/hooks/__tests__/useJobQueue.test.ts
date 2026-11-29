import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';

// A tela da fila lia tabelas-proxy e informava "Processando: 0" e "Tempo Médio: 2s"
// fixos, escondendo jobs parados. Ela precisa ler `job_queue`.
const hook = readFileSync(resolve(__dirname, '../useJobQueue.ts'), 'utf8');

describe('fila de jobs real', () => {
  it('lê job_queue em vez das tabelas-proxy', () => {
    expect(hook).toContain(".from('job_queue')");
    for (const proxy of ['webhook_events', 'driver_evaluations', 'bitrix24_sync']) {
      expect(hook).not.toContain(`from('${proxy}')`);
    }
  });

  it('não informa processamento nem tempo fixos', () => {
    expect(hook).not.toMatch(/totalProcessing:\s*0/);
    expect(hook).not.toMatch(/avgProcessingTimeSeconds:\s*2\b/);
  });

  it('conta PROCESSING e mede o tempo por started_at/completed_at', () => {
    expect(hook).toContain("eq('status', 'PROCESSING')");
    expect(hook).toContain('started_at, completed_at');
    expect(hook).toContain('mediaDeDuracao');
  });

  it('não inventa id de job ao enfileirar', () => {
    expect(hook).not.toContain('simulated-');
    expect(hook).toContain(".from('job_queue')\n        .insert(");
  });

  it('retry zera as tentativas, senão o job morre no primeiro erro', () => {
    const trecho = hook.slice(hook.indexOf('useRetryJob'));
    expect(trecho.slice(0, 1200)).toContain('attempts: 0');
  });
});