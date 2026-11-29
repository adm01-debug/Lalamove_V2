import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

// O total da frota vinha da consulta de ranking, que tem limit(10): o painel
// informava no máximo 10 motoristas qualquer que fosse o tamanho real.
const fonte = readFileSync(resolve(__dirname, '../useAnalyticsData.ts'), 'utf8');

describe('total de motoristas do Analytics', () => {
  it('conta a frota com count head, sem trazer linhas', () => {
    expect(fonte).toContain(".from('drivers').select('*', { count: 'exact', head: true })");
  });

  it('o indicador "Total de motoristas" não usa mais o tamanho do ranking', () => {
    expect(fonte).not.toMatch(/Total de motoristas', value: `\$\{drivers\.length\}/);
  });

  it('o ranking continua limitado a 10', () => {
    const consultaRanking = fonte.slice(fonte.indexOf("select('id, name, completed_deliveries"));
    expect(consultaRanking.slice(0, 300)).toContain('.limit(10)');
  });

  it('erro na contagem não derruba o painel', () => {
    expect(fonte).toContain('driversCountRes.error');
  });
});