import { describe, it, expect } from 'vitest';
import { getGuardianAlert } from '../ordersTable/config';
import type { Order } from '@/types';

function pedido(over: Partial<Order> = {}): Order {
  return {
    id: 'o1',
    lalamoveId: 'LM-1',
    status: 'COMPLETED',
    pickupAddress: 'Rua A',
    deliveryAddress: 'Rua B',
    customerName: 'Cliente',
    customerPhone: '11999990000',
    scheduledAt: new Date(),
    vehicleType: 'MOTO',
    totalCost: 10,
    currency: 'BRL',
    tags: [],
    createdAt: new Date(),
    updatedAt: new Date(),
    ...over,
  } as Order;
}

// Item 731: o selo lia `pod_required`/`pod_url`, nomes que o banco nao tem
// (`requires_pod`/`pod_received`), entao nunca aparecia.
describe('selo Falta POD', () => {
  it('pedido concluido que exige POD sem comprovante mostra o selo', () => {
    expect(getGuardianAlert(pedido({ requiresPod: true, podReceived: false }))?.label).toBe('Falta POD');
  });

  it('comprovante recebido nao mostra o selo', () => {
    expect(getGuardianAlert(pedido({ requiresPod: true, podReceived: true }))).toBeNull();
  });

  it('pedido sem exigencia de POD nao mostra o selo', () => {
    expect(getGuardianAlert(pedido({ requiresPod: false }))).toBeNull();
  });
});
