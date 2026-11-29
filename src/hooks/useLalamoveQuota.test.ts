import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { usagePercent } from '@/hooks/useLalamoveQuota';

describe('usagePercent (A-056)', () => {
  it('percentual ja gravado pelo lalamove-api passa intacto', () => {
    expect(usagePercent(90)).toBe(90);
    expect(usagePercent(12.5)).toBe(12.5);
    expect(usagePercent(100)).toBe(100);
  });

  it('fracao gravada pelo lalamove-gateway vira percentual (o bug: 0,9% no lugar de 90%)', () => {
    expect(usagePercent(0.9)).toBeCloseTo(90, 5);
    expect(usagePercent(0.05)).toBeCloseTo(5, 5);
    expect(usagePercent(1)).toBe(100);
  });

  it('sempre dentro de 0-100 para valores validos', () => {
    for (const v of [0, 0.01, 0.5, 1, 1.5, 50, 100]) {
      const p = usagePercent(v);
      expect(p).toBeGreaterThanOrEqual(0);
      expect(p).toBeLessThanOrEqual(100);
    }
  });

  it('nulo ou invalido vira 0, nao NaN', () => {
    expect(usagePercent(null)).toBe(0);
    expect(usagePercent(undefined)).toBe(0);
    expect(usagePercent(Number.NaN)).toBe(0);
  });
});

describe('migration de padronizacao', () => {
  const sql = readFileSync(resolve(__dirname, '../../supabase/migrations/20261129160000_padroniza_usage_ratio_percentual.sql'), 'utf-8');

  it('trigger compara com 95, nao 0.95', () => {
    expect(sql).toContain('>= 95');
    expect(sql).not.toContain('>= 0.95');
  });

  it('mensagem do alerta nao multiplica por 100 de novo', () => {
    expect(sql).not.toContain('usage_ratio, 0) * 100');
  });

  it('normaliza as linhas historicas em fracao', () => {
    expect(sql).toMatch(/UPDATE public\.lalamove_rate_limits/);
    expect(sql).toContain('usage_ratio * 100');
    expect(sql).toContain('usage_ratio <= 1');
  });
});

describe('gateway grava na mesma escala do lalamove-api', () => {
  const gateway = readFileSync(resolve(__dirname, '../../supabase/functions/lalamove-gateway/index.ts'), 'utf-8');
  const api = readFileSync(resolve(__dirname, '../../supabase/functions/lalamove-api/index.ts'), 'utf-8');

  it('os dois escrevem percentual', () => {
    expect(gateway).toContain('* 100');
    expect(gateway).not.toContain('Math.min(1, Math.max(0, (total - remaining) / total))');
    expect(api).toContain('* 100');
  });
});
