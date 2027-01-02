import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import type { Order } from '@/types';
import type { OrderActionsController } from '../useOrderActionsController';
import { ChangeDriverBox } from '../ChangeDriverBox';
import { reasonLabel } from '@/lib/lalamoveReasons';

const pedido: Order = {
  id: 'ord-1',
  lalamoveId: 'LM-777',
  internalOrderId: 'PV-901',
  status: 'ON_GOING',
  pickupAddress: 'Rua A, 10',
  deliveryAddress: 'Rua B, 20',
  customerName: 'Cliente Teste',
  customerPhone: '11999999999',
  scheduledAt: new Date('2026-12-14T10:00:00Z'),
  vehicleType: 'MOTORCYCLE',
  totalCost: 42.5,
  currency: 'BRL',
  tags: [],
  createdAt: new Date('2026-12-14T09:00:00Z'),
  updatedAt: new Date('2026-12-14T09:00:00Z'),
  driverId: 'drv-uuid',
  driverLalamoveId: '967219',
  driverName: 'Carlos Souza',
  driverPhone: '11988887777',
} as Order;

function controlador(patch: Partial<OrderActionsController> = {}): OrderActionsController {
  return {
    order: pedido,
    canChangeDriver: true,
    showChangeDriver: true,
    setShowChangeDriver: vi.fn(),
    changeDriverReason: 'DRIVER_LATE',
    setChangeDriverReason: vi.fn(),
    changeDriverReasons: [
      { value: 'DRIVER_LATE', label: 'Motorista atrasado' },
      { value: 'OTHER', label: 'Outro motivo' },
    ],
    changeDriverMutation: { isPending: false, mutate: vi.fn() },
    ...patch,
  } as unknown as OrderActionsController;
}

describe('UX-130/UX-138 — troca de motorista diz o que muda antes de confirmar', () => {
  it('mostra pedido, motorista que sai e o motivo escolhido', () => {
    render(<ChangeDriverBox c={controlador()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Troca' }));

    const dialogo = screen.getByRole('alertdialog');
    const texto = dialogo.textContent ?? '';
    expect(texto).toContain('PV-901');
    expect(texto).toContain('Carlos Souza');
    // O rotulo sai do contrato canonico (reasonLabel), nunca do codigo cru.
    expect(texto).toContain('Motorista atrasado');
    expect(reasonLabel('DRIVER_LATE')).toBe('Motorista atrasado');
    expect(texto).not.toContain('Motivo informado: DRIVER_LATE');
  });

  it('avisa que o pedido nao e cancelado, mantem o valor e a troca nao desfaz', () => {
    render(<ChangeDriverBox c={controlador()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Troca' }));

    const texto = screen.getByRole('alertdialog').textContent ?? '';
    expect(texto).toContain('não é cancelado');
    // E014: ninguem confirmou o preco da troca com a Lalamove; a tela nao promete.
    expect(texto).not.toContain('mesmo valor');
    expect(texto).toContain('não pode ser desfeita');
  });

  it('cai no id da Lalamove quando o pedido nao tem id interno', () => {
    render(<ChangeDriverBox c={controlador({ order: { ...pedido, internalOrderId: undefined } })} />);
    fireEvent.click(screen.getByRole('button', { name: 'Confirmar Troca' }));
    expect(screen.getByRole('alertdialog').textContent ?? '').toContain('LM-777');
  });
});
