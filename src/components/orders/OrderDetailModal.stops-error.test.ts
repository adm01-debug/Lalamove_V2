import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const src = readFileSync(join(process.cwd(), 'src/components/orders/OrderDetailModal.tsx'), 'utf8');

/**
 * Etapa 157 / achado M-075: a queryFn de lalamove_stops engolia o erro do
 * PostgREST, entao isError nunca ficava true e o bloco de erro ja escrito
 * (codigos de entrega + POD/POP) nunca renderizava — a falha aparecia como
 * "pedido sem parada".
 */
describe('OrderDetailModal — consulta de paradas propaga a falha', () => {
  const inicio = src.indexOf("queryKey: ['order-stops'");
  const fim = src.indexOf('enabled:', inicio);
  const bloco = src.slice(inicio, fim);

  it('a queryFn de paradas lanca o erro do supabase', () => {
    expect(inicio).toBeGreaterThan(-1);
    expect(bloco).toMatch(/const \{ data, error \} = await supabase/);
    expect(bloco).toMatch(/if \(error\) throw error;/);
  });

  it('o aviso de erro cobre as secoes de codigos e de POD/POP', () => {
    expect(src).toMatch(/stopsError &&/);
    expect(src).toMatch(/códigos de entrega e as\s+provas \(POD\/POP\)/);
    expect(src).toMatch(/refetchStops\(\)/);
  });
});
