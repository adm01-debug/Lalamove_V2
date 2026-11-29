import { describe, expect, it } from 'vitest';
import { exportFileName, orderToExportRow, ordersToExportRows } from '@/lib/orderExportRows';
import type { Order } from '@/types';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const base: Order = {
  id: 'uuid-1',
  lalamoveId: 'LAL-0001',
  internalOrderId: 'PED-1',
  status: 'ON_GOING',
  pickupAddress: 'Rua A, 10',
  deliveryAddress: 'Av. B, 20',
  customerName: 'João Silva',
  customerPhone: '+5511999999999',
  scheduledAt: new Date('2026-11-29T10:00:00Z'),
  estimatedDelivery: new Date('2026-11-29T11:00:00Z'),
  vehicleType: 'CAR',
  totalCost: 57.9,
  currency: 'BRL',
  tags: [],
  createdAt: new Date('2026-11-29T09:00:00Z'),
  updatedAt: new Date('2026-11-29T10:30:00Z'),
};

describe('orderToExportRow', () => {
  it('achata os campos essenciais com cabeçalho em português', () => {
    const row = orderToExportRow(base);
    expect(row['ID Lalamove']).toBe('LAL-0001');
    expect(row['ID interno']).toBe('PED-1');
    expect(row['Cliente']).toBe('João Silva');
    expect(row['Valor']).toBe(57.9);
    expect(row['Moeda']).toBe('BRL');
  });

  it('devolve texto vazio (não "undefined") para campo ausente', () => {
    const row = orderToExportRow({ ...base, driverName: undefined, actualDelivery: undefined });
    expect(row['Motorista']).toBe('');
    expect(row['Entregue em']).toBe('');
  });

  it('mantém vírgula do endereço intacta — o escape é do exportToCSV', () => {
    expect(orderToExportRow(base)['Coleta']).toBe('Rua A, 10');
  });

  it('converte todos os pedidos, na ordem recebida', () => {
    const rows = ordersToExportRows([base, { ...base, lalamoveId: 'LAL-0002' }]);
    expect(rows.map(r => r['ID Lalamove'])).toEqual(['LAL-0001', 'LAL-0002']);
  });
});

describe('exportFileName', () => {
  const agora = new Date('2026-11-29T12:00:00Z');

  it('usa a data de hoje', () => {
    expect(exportFileName(agora)).toBe('pedidos_2026-11-29');
  });

  it('inclui o filtro de status quando não é ALL', () => {
    expect(exportFileName(agora, 'COMPLETED')).toBe('pedidos_2026-11-29_completed');
    expect(exportFileName(agora, 'ALL')).toBe('pedidos_2026-11-29');
  });

  it('sanitiza o termo de busca', () => {
    expect(exportFileName(agora, 'ALL', 'João/^Silva')).toBe('pedidos_2026-11-29_João-Silva');
  });
});

describe('contrato da tela de pedidos', () => {
  const page = readFileSync(resolve(process.cwd(), 'src/pages/OrdersPage.tsx'), 'utf8');
  const hook = readFileSync(resolve(process.cwd(), 'src/hooks/useRecentOrders.ts'), 'utf8');

  it('o botão Exportar tem handler (Menu com Excel e CSV)', () => {
    expect(page).toContain('DropdownMenuTrigger');
    expect(page).toContain("handleExport('excel')");
    expect(page).toContain("handleExport('csv')");
  });

  it('exporta o filtro inteiro, não só a página em mãos', () => {
    expect(page).toContain('fetchOrdersForExport');
    // a fonte dos dados da exportacao tem de ser a consulta completa
    expect(page).not.toMatch(/const todas = (filteredOrders|orders)\b/);
    expect(hook).toContain('EXPORT_MAX_ROWS');
    expect(hook).toContain('.range(from, from + EXPORT_CHUNK - 1)');
  });

  it('avisa em vez de falhar calado quando não há nada', () => {
    expect(page).toContain("toast.error('Nenhum pedido para exportar com este filtro.'");
  });
});
