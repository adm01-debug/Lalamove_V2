import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { Order } from '@/types';
import { OrderAiAnalysisBox } from './OrderAiAnalysisBox';

const invokeMock = vi.fn();
const toastError = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { functions: { invoke: (...a: unknown[]) => invokeMock(...a) } },
}));
vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: (...a: unknown[]) => toastError(...a) } }));

let flagLigada = true;
vi.mock('@/hooks/useFeatureFlags', () => ({
  useFeatureFlag: () => ({ isEnabled: flagLigada, isLoading: false }),
}));

let gestor = true;
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ isManagerOrAbove: () => gestor, isLoading: false }),
}));

const PEDIDO = {
  id: '11111111-1111-4111-8111-111111111111',
  lalamoveId: 'LM-7788',
  internalOrderId: 'PED-42',
} as unknown as Order;

function restaurar() {
  flagLigada = true;
  gestor = true;
  invokeMock.mockReset();
  toastError.mockReset();
}

describe('OrderAiAnalysisBox (item 756)', () => {
  beforeEach(restaurar);

  it('envia analyze-order com o id do pedido e mostra a resposta da IA', async () => {
    invokeMock.mockResolvedValue({ data: { response: 'Pedido no prazo. Sugiro avisar o destinatario.' }, error: null });
    render(<OrderAiAnalysisBox order={PEDIDO} />);

    fireEvent.click(screen.getByRole('button', { name: /Analisar com IA/i }));

    await waitFor(() => {
      expect(screen.getByRole('region', { name: /Resultado da analise de IA do pedido/i })).toBeTruthy();
    });
    expect(screen.getByText(/Pedido no prazo/)).toBeTruthy();
    const [funcao, opcoes] = invokeMock.mock.calls[0];
    expect(funcao).toBe('route-analyzer');
    expect(opcoes.body).toMatchObject({ action: 'analyze-order', orderId: PEDIDO.id });
    expect(opcoes.body.message).toContain('PED-42');
  });

  it('avisa o operador quando a IA falha em vez de fingir sucesso', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error('AI credits exhausted') });
    render(<OrderAiAnalysisBox order={PEDIDO} />);

    fireEvent.click(screen.getByRole('button', { name: /Analisar com IA/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalled());
    expect(screen.queryByRole('region', { name: /Resultado da analise de IA do pedido/i })).toBeNull();
  });

  it('nao aparece com a flag desligada nem para quem nao e gestor', () => {
    flagLigada = false;
    const { unmount } = render(<OrderAiAnalysisBox order={PEDIDO} />);
    expect(screen.queryByRole('button', { name: /Analisar com IA/i })).toBeNull();
    unmount();

    flagLigada = true;
    gestor = false;
    render(<OrderAiAnalysisBox order={PEDIDO} />);
    expect(screen.queryByRole('button', { name: /Analisar com IA/i })).toBeNull();
    expect(invokeMock).not.toHaveBeenCalled();
  });
});
