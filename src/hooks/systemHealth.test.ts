import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const hook = readFileSync(resolve(__dirname, 'useSystemHealth.ts'), 'utf-8');
const page = readFileSync(resolve(__dirname, '../pages/SystemHealthPage.tsx'), 'utf-8');
const edge = readFileSync(resolve(__dirname, '../../supabase/functions/get-mapbox-token/index.ts'), 'utf-8');

describe('painel de saude nao mostra numero inventado (M-067)', () => {
  it('uptime e conexoes fixas nao existem mais', () => {
    expect(hook).not.toContain("'99.9%'");
    expect(hook).not.toContain('dbConnections: 15');
    expect(hook).not.toContain('frontendUptime');
    expect(page).not.toContain('Connections:');
  });

  it('a disponibilidade exibida vem da metrica real', () => {
    expect(page).toContain('useSLOMetrics');
    expect(page).toContain('slo.availability.value');
  });

  it('latencia da funcao continua sendo medicao real', () => {
    expect(hook).toContain('const fnLatency = Date.now() - fnStart;');
  });

  it('o cartao de CRM do Bitrix24 deu lugar ao espelho Singu', () => {
    expect(page).not.toContain("'Bitrix24'");
    expect(page).toContain("'Cadastros Externos'");
    expect(page).toContain('health.externalAPIs.cadastrosExternos');
  });
});

describe('health check nao devolve o token do Mapbox', () => {
  it('responde { ok: true } antes de montar a resposta com o token', () => {
    expect(edge).toContain('healthCheck');
    const iHealth = edge.indexOf('if (healthCheck) {');
    expect(iHealth).toBeGreaterThan(-1);
    expect(edge.slice(iHealth, iHealth + 200)).toContain('ok: true');
  });

  it('a validacao de contrato vem antes do desvio (corpo invalido continua 422)', () => {
    const iContract = edge.indexOf('if (!contract.ok) return errorResponse(contract, corsFor(req));');
    const iHealth = edge.indexOf('if (healthCheck) {');
    expect(iContract).toBeGreaterThan(-1);
    expect(iContract).toBeLessThan(iHealth);
  });
});