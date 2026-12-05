import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const h = vi.hoisted(() => ({
  mutateAsync: vi.fn(),
  open: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock('@/hooks/useLalamoveUapi', () => ({
  UapiError: class extends Error {},
  useUapiOrderHistory: () => ({
    data: {
      pages: [
        {
          orders: [{ order_uuid: 'u1', order_display_id: 'ORD-1', total_fee_fen: 1000 }],
          has_next: false,
        },
      ],
    },
    isLoading: false,
    isError: false,
    error: null,
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    refetch: vi.fn(),
  }),
  flattenOrderPages: (pages: Array<{ orders: unknown[] }>) => pages.flatMap((p) => p.orders),
  lastPageFreshness: () => undefined,
  useDownloadReceipt: () => ({ mutateAsync: h.mutateAsync, isPending: false }),
}));

vi.mock('sonner', () => ({ toast: { success: h.toastSuccess, error: h.toastError } }));

import { UapiOrderHistoryPanel } from '@/components/lalamove/UapiOrderHistoryPanel';

describe('etapa 212: comprovante abre mesmo quando o popup atrasado seria bloqueado', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal('open', h.open);
  });

  it('abre a aba no clique e navega para o comprovante depois do await', async () => {
    const win = { opener: {}, location: { href: '' }, close: vi.fn() };
    h.open.mockReturnValueOnce(win);
    h.mutateAsync.mockResolvedValue('https://exemplo/comprovante.pdf');

    render(<UapiOrderHistoryPanel />);
    fireEvent.click(screen.getByRole('button', { name: /comprovante do pedido ORD-1/i }));

    expect(h.open).toHaveBeenCalledWith('about:blank', '_blank');
    await waitFor(() => expect(win.location.href).toBe('https://exemplo/comprovante.pdf'));
    expect(win.opener).toBeNull();
    expect(h.toastError).not.toHaveBeenCalled();
  });

  it('quando o navegador bloqueia a aba, oferece o link no toast', async () => {
    h.open.mockReturnValueOnce(null);
    h.mutateAsync.mockResolvedValue('https://exemplo/comprovante.pdf');

    render(<UapiOrderHistoryPanel />);
    fireEvent.click(screen.getByRole('button', { name: /comprovante do pedido ORD-1/i }));

    await waitFor(() => expect(h.toastSuccess).toHaveBeenCalledTimes(1));
    const opcoes = h.toastSuccess.mock.calls[0][1];
    opcoes.action.onClick();
    expect(h.open).toHaveBeenLastCalledWith('https://exemplo/comprovante.pdf', '_blank', 'noopener,noreferrer');
  });

  it('falha ao obter o comprovante fecha a aba vazia e avisa', async () => {
    const win = { opener: {}, location: { href: '' }, close: vi.fn() };
    h.open.mockReturnValueOnce(win);
    h.mutateAsync.mockRejectedValue(new Error('boom'));

    render(<UapiOrderHistoryPanel />);
    fireEvent.click(screen.getByRole('button', { name: /comprovante do pedido ORD-1/i }));

    await waitFor(() => expect(h.toastError).toHaveBeenCalledTimes(1));
    expect(win.close).toHaveBeenCalled();
    expect(win.location.href).toBe('');
  });
});