import { describe, it, expect, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

// UX-124: o Esc do Radix fechava o wizard por fora do `onOpenChange`, entao
// dado digitado era descartado sem confirmacao. O teste liga/desliga o estado
// "sujo" e verifica as duas saidas.
const estado = vi.hoisted(() => ({ sujo: false }));

vi.mock('@/hooks/useDirtyTracker', () => ({
  useDirtyTracker: () => estado.sujo,
  useGuardDeSaida: () => {},
}));

vi.mock('@/components/orders/newOrder/useNewOrderController', () => ({
  useNewOrderController: () => ({
    step: 'form',
    form: {},
    quotation: null,
    error: null,
    priceChange: null,
    resetAll: vi.fn(),
    setStep: vi.fn(),
    setQuotation: vi.fn(),
    setError: vi.fn(),
    handleGetQuotation: vi.fn(),
    handleCreateOrder: vi.fn(),
  }),
}));

vi.mock('@/components/orders/newOrder/NewOrderFormView', () => ({
  NewOrderFormView: () => <p>formulario</p>,
}));

import { NewOrderDialog } from '@/components/orders/NewOrderDialog';

function montar(): { onOpenChange: ReturnType<typeof vi.fn> } {
  const onOpenChange = vi.fn();
  render(<NewOrderDialog open onOpenChange={onOpenChange} onSuccess={vi.fn()} />);
  return { onOpenChange };
}

describe('NewOrderDialog: Esc com dado digitado (UX-124)', () => {
  beforeEach(() => {
    estado.sujo = false;
  });

  it('com dado digitado pede confirmacao e nao fecha', async () => {
    estado.sujo = true;
    const { onOpenChange } = montar();
    expect(await screen.findByText('formulario')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });

    expect(await screen.findByText('Descartar este pedido?')).toBeTruthy();
    expect(onOpenChange).not.toHaveBeenCalled();
  });

  it('sem dado digitado o Esc fecha direto', async () => {
    const { onOpenChange } = montar();
    expect(await screen.findByText('formulario')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(screen.queryByText('Descartar este pedido?')).toBeNull();
  });

  it('descartar pela confirmacao fecha o wizard', async () => {
    estado.sujo = true;
    const { onOpenChange } = montar();
    expect(await screen.findByText('formulario')).toBeTruthy();

    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    fireEvent.click(await screen.findByRole('button', { name: 'Descartar' }));

    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
  });
});
