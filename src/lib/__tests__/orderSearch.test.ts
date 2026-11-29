import { describe, expect, it } from 'vitest';
import {
  buildOrdersFilter,
  escapeFilterValue,
  splitSearchTerms,
  usesUnsupportedOperator,
} from '@/lib/orderSearch';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

describe('escapeFilterValue', () => {
  it('escapa os caracteres que reescrevem o filtro do PostgREST', () => {
    expect(escapeFilterValue('a,b')).toBe('a\\,b');
    expect(escapeFilterValue('(x)')).toBe('\\(x\\)');
    expect(escapeFilterValue('a.b')).toBe('a\\.b');
    expect(escapeFilterValue('100%')).toBe('100\\%');
    expect(escapeFilterValue('a*b')).toBe('a\\*b');
    expect(escapeFilterValue('a_b')).toBe('a\\_b');
  });

  it('mantém texto comum intacto', () => {
    expect(escapeFilterValue('João Silva')).toBe('João Silva');
    expect(escapeFilterValue('LAL-123456')).toBe('LAL-123456');
  });
});

describe('buildOrdersFilter', () => {
  it('devolve null quando não há termo', () => {
    expect(buildOrdersFilter('   ')).toBeNull();
    expect(buildOrdersFilter('')).toBeNull();
  });

  it('busca o termo nas três colunas', () => {
    expect(buildOrdersFilter('PED-1')).toBe(
      'lalamove_id.ilike.%PED-1%,customer_name.ilike.%PED-1%,internal_order_id.ilike.%PED-1%',
    );
  });

  it('termos separados por espaço valem como E entre grupos', () => {
    const f = buildOrdersFilter('joao silva');
    expect(f).toBe(
      '(lalamove_id.ilike.%joao%,customer_name.ilike.%joao%,internal_order_id.ilike.%joao%),' +
        '(lalamove_id.ilike.%silva%,customer_name.ilike.%silva%,internal_order_id.ilike.%silva%)',
    );
  });

  it('vírgula digitada pelo usuário não vira filtro novo', () => {
    const f = buildOrdersFilter('a,b') ?? '';
    expect(f.match(/lalamove_id\.ilike/g)).toHaveLength(1);
    expect(f).toContain('a\\,b');
  });
});

describe('sintaxe estendida', () => {
  it('reconhece os operadores que não têm efeito na busca de pedidos', () => {
    for (const termo of ['^ORD-', 'x$', '=exato', '!fora', "'inclui", 'a | b']) {
      expect(usesUnsupportedOperator(termo), termo).toBe(true);
    }
    expect(usesUnsupportedOperator('João Silva')).toBe(false);
  });
});

describe('OrdersPage', () => {
  const page = readFileSync(resolve(process.cwd(), 'src/pages/OrdersPage.tsx'), 'utf8');

  it('não promete operadores avançados na lista que pagina no servidor', () => {
    expect(page).not.toContain('SearchInputWithHelp');
    expect(page).not.toContain('useFuseSearch');
    expect(page).toContain('Input');
  });

  it('mostra os pedidos que o banco devolveu, sem filtrar de novo na página', () => {
    expect(page).toContain('filteredOrders');
    expect(page).not.toContain('searchResults');
  });
});

describe('useRecentOrders', () => {
  const hook = readFileSync(resolve(process.cwd(), 'src/hooks/useRecentOrders.ts'), 'utf8');

  it('usa o filtro escapado em vez de colar o termo cru', () => {
    expect(hook).toContain('buildOrdersFilter');
    expect(hook).toMatch(/\.or\(searchFilter\)/);
    expect(hook).not.toContain('ilike.%${query}%');
  });
});
