import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// Etapa 167: a consulta e o aviso de erro sairam do modal e vivem nos arquivos
// abaixo; a guarda passa a ler de la.
const src = readFileSync(
  join(process.cwd(), 'src/components/orders/orderDetail/useOrderDetailData.ts'),
  'utf8',
);
const ui = readFileSync(
  join(process.cwd(), 'src/components/orders/orderDetail/DeliveryCodesSection.tsx'),
  'utf8',
);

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
    expect(ui).toMatch(/stopsError &&/);
    expect(ui).toMatch(/códigos de entrega e as provas\s+\(POD\/POP\)/);
    expect(ui).toMatch(/refetchStops\(\)/);
  });
});
