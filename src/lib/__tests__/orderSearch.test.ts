import { describe, expect, it } from 'vitest';
import { buildOrdersFilter, escapeFilterValue, usesUnsupportedOperator } from '@/lib/orderSearch';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('escapeFilterValue', () => {
  it('entrega o termo entre aspas, unico valor para o PostgREST', () => {
    expect(escapeFilterValue('a,b')).toBe('"%a,b%"');
    expect(escapeFilterValue('(x)')).toBe('"%(x)%"');
    expect(escapeFilterValue('a.b')).toBe('"%a.b%"');
    expect(escapeFilterValue('100%')).toBe('"%100\\\\%%"');
    expect(escapeFilterValue('a*b')).toBe('"%a*b%"');
  });

  it('escapa o que fecha a aspa ou o escape', () => {
    expect(escapeFilterValue('a"b')).toBe('"%a\\"b%"');
    expect(escapeFilterValue('a\\b')).toBe('"%a\\\\\\\\b%"');
  });

  // Conferido num PostgREST 13 real: "a_b" deixa de trazer "axb".
  it('trata % e _ digitados como texto, nao como curinga', () => {
    expect(escapeFilterValue('a_b')).toBe('"%a\\\\_b%"');
  });

  it('mantem texto comum intacto', () => {
    expect(escapeFilterValue('Joao Silva')).toBe('"%Joao Silva%"');
    expect(escapeFilterValue('LAL-123456')).toBe('"%LAL-123456%"');
  });
});

describe('buildOrdersFilter', () => {
  it('devolve null quando nao ha termo', () => {
    expect(buildOrdersFilter('   ')).toBeNull();
    expect(buildOrdersFilter('')).toBeNull();
  });

  it('busca o termo nas tres colunas', () => {
    expect(buildOrdersFilter('PED-1')).toBe(
      'lalamove_id.ilike."%PED-1%",customer_name.ilike."%PED-1%",internal_order_id.ilike."%PED-1%"',
    );
  });

  it('termos separados por espaco valem como E entre grupos', () => {
    const f = buildOrdersFilter('joao silva');
    expect(f).toBe(
      'and(or(lalamove_id.ilike."%joao%",customer_name.ilike."%joao%",internal_order_id.ilike."%joao%"),' +
        'or(lalamove_id.ilike."%silva%",customer_name.ilike."%silva%",internal_order_id.ilike."%silva%"))',
    );
  });

  it('virgula digitada pelo usuario nao vira filtro novo', () => {
    const f = buildOrdersFilter('a,b') ?? '';
    expect(f.match(/lalamove_id\.ilike/g)).toHaveLength(1);
    expect(f).toContain('"%a,b%"');
  });
});

describe('sintaxe estendida', () => {
  it('reconhece os operadores que nao tem efeito na busca de pedidos', () => {
    for (const termo of ['^ORD-', 'x$', '=exato', '!fora', "'inclui", 'a | b']) {
      expect(usesUnsupportedOperator(termo), termo).toBe(true);
    }
    expect(usesUnsupportedOperator('Joao Silva')).toBe(false);
  });
});

describe('OrdersPage', () => {
  const page = readFileSync(resolve(process.cwd(), 'src/pages/OrdersPage.tsx'), 'utf8');

  it('nao promete operadores avancados na lista que pagina no servidor', () => {
    expect(page).not.toContain('SearchInputWithHelp');
    expect(page).not.toContain('useFuseSearch');
    expect(page).toContain('Input');
  });

  it('mostra os pedidos que o banco devolveu, sem filtrar de novo na pagina', () => {
    expect(page).toContain('filteredOrders');
    expect(page).not.toContain('searchResults');
  });
});

describe('useRecentOrders', () => {
  // Item 598: a consulta saiu do hook para o servico de pedidos; o filtro escapado mora la.
  const service = readFileSync(resolve(process.cwd(), 'src/services/orders.ts'), 'utf8');

  it('usa o filtro escapado em vez de colar o termo cru', () => {
    expect(service).toContain('buildOrdersFilter');
    expect(service).toMatch(/\.or\(searchFilter\)/);
    expect(service).not.toContain('ilike.%${query}%');
  });
});