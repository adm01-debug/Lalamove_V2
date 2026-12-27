import { describe, it, expect, vi, beforeEach } from 'vitest';

const estado = vi.hoisted(() => ({
  pedidos: [] as Record<string, unknown>[],
  telefones: [] as Record<string, unknown>[],
  erroTelefones: null as unknown,
  chamadas: [] as Array<{ tabela: string; colunas: string; ids?: string[] }>,
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => {
      const chamada: { tabela: string; colunas: string; ids?: string[] } = { tabela, colunas: '' };
      estado.chamadas.push(chamada);
      const b: Record<string, unknown> = {};
      for (const m of ['eq', 'or', 'order', 'range']) b[m] = () => b;
      b.select = (colunas: string) => { chamada.colunas = colunas; return b; };
      b.in = (_coluna: string, ids: string[]) => { chamada.ids = ids; return b; };
      b.then = (ok: (v: unknown) => unknown) =>
        Promise.resolve(
          tabela === 'lalamove_orders'
            ? { data: estado.pedidos, count: estado.pedidos.length, error: null }
            : { data: estado.erroTelefones ? null : estado.telefones, error: estado.erroTelefones },
        ).then(ok);
      return b;
    },
  },
}));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn(), warn: vi.fn() } }));

import { logger } from '@/utils/logger';
import { TELEFONE_INDISPONIVEL, TELEFONE_RESTRITO } from '@/lib/telefoneRestrito';
import { fetchAllOrders, fetchOrders } from '../orders';

const pedido = (id: string) => ({
  id, lalamove_id: `L-${id}`, status: 'ON_GOING', customer_name: 'Cliente',
  requires_pod: true, pod_received: false, supplier_contact: 'Fornecedor',
  drivers: { name: 'Motorista', phone: TELEFONE_RESTRITO, lalamove_id: null },
});

describe('telefone dos pedidos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    estado.chamadas.length = 0;
    estado.pedidos = [pedido('1'), pedido('2')];
    estado.telefones = [
      { id: '1', customer_phone: '+5541900000011' },
      { id: '2', customer_phone: TELEFONE_RESTRITO },
    ];
    estado.erroTelefones = null;
  });

  it('nao pede telefone nem `*` a tabela de pedidos', async () => {
    await fetchOrders(1);
    const lista = estado.chamadas.find((c) => c.tabela === 'lalamove_orders');
    expect(lista?.colunas).not.toMatch(/\*|customer_phone|driver_phone|pickup_contact_phone/);
    expect(lista?.colunas).toMatch(/drivers:drivers_safe_view/);
  });

  it('mostra o telefone como a visao devolve e mantem comprovante e fornecedor', async () => {
    const { orders } = await fetchOrders(1);
    expect(orders.map((o) => o.customerPhone)).toEqual(['+5541900000011', TELEFONE_RESTRITO]);
    expect(orders[0].driverPhone).toBe(TELEFONE_RESTRITO);
    expect(orders[0].requiresPod).toBe(true);
    expect(orders[0].podReceived).toBe(false);
    expect(orders[0].supplierContact).toBe('Fornecedor');
  });

  it('falha ao ler telefone nao derruba a lista e fica visivel', async () => {
    estado.erroTelefones = { code: '42501', message: 'permission denied' };
    const { orders } = await fetchOrders(1);
    expect(orders).toHaveLength(2);
    expect(orders[0].customerPhone).toBe(TELEFONE_INDISPONIVEL);
    expect(logger.error).toHaveBeenCalled();
  });

  it('divide os ids em lotes de 100 na planilha', async () => {
    estado.pedidos = Array.from({ length: 250 }, (_, i) => pedido(String(i)));
    await fetchAllOrders();
    const lotes = estado.chamadas.filter((c) => c.tabela === 'orders_operator_view').map((c) => c.ids?.length);
    expect(lotes).toEqual([100, 100, 50]);
  });

  it('lista vazia nao consulta telefone', async () => {
    estado.pedidos = [];
    await fetchOrders(1);
    expect(estado.chamadas.map((c) => c.tabela)).toEqual(['lalamove_orders']);
  });
});
