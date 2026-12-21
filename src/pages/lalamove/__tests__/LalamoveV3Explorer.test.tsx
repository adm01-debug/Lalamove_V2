import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { LalamoveV3Explorer } from '../LalamoveV3Explorer';

const mutateAsync = vi.fn();
const toastError = vi.fn();
const toastSuccess = vi.fn();

vi.mock('@/hooks/useLalamove', () => ({
  useLalamoveActionMutation: () => ({ mutateAsync, isPending: false }),
  useV3KeysStatus: () => ({ data: { ok: true, configured: true, apiKeyPreview: 'ABC…' } }),
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: (...a: unknown[]) => toastError(...a), success: (...a: unknown[]) => toastSuccess(...a) }),
}));

describe('LalamoveV3Explorer (item 79)', () => {
  beforeEach(() => {
    mutateAsync.mockReset();
    toastError.mockReset();
  });

  it('chama uma acao nomeada real do gateway, nunca a passagem generica v3', async () => {
    mutateAsync.mockResolvedValue({ status: 'ok' });
    render(<LalamoveV3Explorer />);

    fireEvent.click(screen.getByRole('button', { name: /executar cities/i }));

    await waitFor(() => expect(mutateAsync).toHaveBeenCalledTimes(1));
    expect(mutateAsync).toHaveBeenCalledWith({ acao: 'cities', params: {}, corpo: undefined });
    expect(await screen.findByText(/"status": "ok"/)).toBeTruthy();
  });

  it('mostra o erro real da chamada em vez de mensagem generica', async () => {
    mutateAsync.mockRejectedValue(new Error('Ação "cities" não é reconhecida'));
    render(<LalamoveV3Explorer />);

    fireEvent.click(screen.getByRole('button', { name: /executar cities/i }));

    await waitFor(() => expect(toastError).toHaveBeenCalledWith('Ação "cities" não é reconhecida'));
  });
});
