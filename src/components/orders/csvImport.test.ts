import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CSV_MAX_ROWS, detectIdColumn, extractOrderIds, looksLikeLalamoveId } from '@/components/orders/csvImport';

/**
 * Etapa 158 / M-076: sem coluna reconhecida o importador usava a PRIMEIRA coluna
 * como ID. Um CSV com "Cliente" na frente disparava lotes pagos a Lalamove com
 * nomes no lugar de numeros de corrida.
 */
describe('detectIdColumn', () => {
  it('nao adivinha a primeira coluna quando nada e reconhecido', () => {
    expect(detectIdColumn(['Cliente', 'Endereco', 'Data'])).toBeNull();
    expect(detectIdColumn([])).toBeNull();
  });

  it('reconhece os cabecalhos do projeto', () => {
    expect(detectIdColumn(['Cliente', 'order_id'])).toBe('order_id');
    expect(detectIdColumn(['Número do Pedido'])).toBe('Número do Pedido');
  });
});

describe('extractOrderIds', () => {
  const rows = (values: string[]) => values.map(v => ({ id: v }));

  it('deduplica e ignora valores curtos', () => {
    const { ids } = extractOrderIds(rows(['3443160224863834408', '3443160224863834408', '12345', '3443160224863834409']), 'id');
    expect(ids).toEqual(['3443160224863834408', '3443160224863834409']);
  });

  it('aplica o teto e informa quantos ficaram de fora', () => {
    const many = Array.from({ length: CSV_MAX_ROWS + 7 }, (_, i) => `34431602248638${String(i).padStart(5, '0')}`);
    const out = extractOrderIds(rows(many), 'id');
    expect(out.ids).toHaveLength(CSV_MAX_ROWS);
    expect(out.totalBeforeLimit).toBe(CSV_MAX_ROWS + 7);
    expect(out.dropped).toBe(7);
  });

  it('ID fora do padrao numerico avisa mas NAO e descartado', () => {
    const out = extractOrderIds(rows(['INT-2026-000123', '3443160224863834408']), 'id');
    expect(out.ids).toEqual(['INT-2026-000123', '3443160224863834408']);
    expect(out.offFormat).toBe(1);
  });

  it('coluna vazia devolve lista vazia', () => {
    const out = extractOrderIds([{ id: '' }, { id: '  ' }], 'id');
    expect(out.ids).toEqual([]);
    expect(out.dropped).toBe(0);
  });
});

describe('looksLikeLalamoveId', () => {
  it('so aceita digito longo como padrao de corrida', () => {
    expect(looksLikeLalamoveId('3443160224863834408')).toBe(true);
    expect(looksLikeLalamoveId('3443160')).toBe(false);
    expect(looksLikeLalamoveId('Cliente A')).toBe(false);
    expect(looksLikeLalamoveId('2026-11-29')).toBe(false);
  });
});

describe('dialogo nao permite importacao sem coluna escolhida (etapa 158)', () => {
  const src = readFileSync(resolve(process.cwd(), 'src/components/orders/ImportCSVDialog.tsx'), 'utf8');

  it('removido o fallback para headers[0]', () => {
    expect(src).not.toContain('|| headers[0]');
    expect(src).not.toContain('|| fields[0]');
  });

  it('tem escolha de coluna, teto e cancelamento', () => {
    expect(src).toContain('Qual coluna tem o número da corrida?');
    expect(src).toContain('extractOrderIds(rows, column)');
    expect(src).toContain('onClick={handleCancel}');
    expect(src).toContain('importAbort.current');
    expect(src).toContain('disabled={importing}');
  });

  it('o lote checa o cancelamento entre lotes', () => {
    expect(src).toContain('if (importAbort.current) { stopped = true; break; }');
  });
});
