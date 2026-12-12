import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { ManualMessageComposer } from './ManualMessageComposer';

type Opcoes = {
  onSuccess?: (resultado: { outcome: 'sent' | 'blocked' | 'failed'; reason?: string }) => void;
  onError?: (erro: Error) => void;
};

const envio = {
  mutate: vi.fn<(texto: string, opcoes: Opcoes) => void>(),
  isPending: false,
};

vi.mock('@/hooks/useSendManualMessage', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/hooks/useSendManualMessage')>();
  return { ...actual, useSendManualMessage: () => envio };
});

function ultimaChamada(): Opcoes {
  const chamadas = envio.mutate.mock.calls;
  return chamadas[chamadas.length - 1][1];
}

describe('ManualMessageComposer (etapa 132)', () => {
  it('nao deixa enviar sem texto', () => {
    envio.mutate.mockClear();
    render(<ManualMessageComposer orderId="pedido-1" />);
    const botao = screen.getByRole('button', { name: /Enviar mensagem/i }) as HTMLButtonElement;
    expect(botao.disabled).toBe(true);
  });

  it('pede confirmacao antes de mandar e relata bloqueio por opt-out', () => {
    envio.mutate.mockReset();
    render(<ManualMessageComposer orderId="pedido-1" driverName="Carlos" />);
    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Portao 2 fechado, use a entrada de tras.' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Enviar mensagem/i }));

    expect(screen.getByText(/Enviar esta mensagem para Carlos agora/)).toBeTruthy();
    expect(envio.mutate).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: /Confirmar envio/i }));
    expect(envio.mutate).toHaveBeenCalledWith(
      'Portao 2 fechado, use a entrada de tras.',
      expect.anything(),
    );

    act(() => {
      ultimaChamada().onSuccess?.({ outcome: 'blocked', reason: 'opt_out' });
    });
    expect(screen.getByRole('status').textContent).toMatch(/pediu para nao receber mensagens/);
  });

  it('limpa o campo depois de enviar com sucesso', () => {
    envio.mutate.mockReset();
    render(<ManualMessageComposer orderId="pedido-1" />);
    const campo = screen.getByRole('textbox') as HTMLTextAreaElement;
    fireEvent.change(campo, { target: { value: 'Chegue pela portaria B.' } });
    fireEvent.click(screen.getByRole('button', { name: /Enviar mensagem/i }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar envio/i }));

    act(() => {
      ultimaChamada().onSuccess?.({ outcome: 'sent' });
    });

    expect(screen.getByRole('textbox')).toHaveProperty('value', '');
    expect(screen.getByRole('status').textContent).toMatch(/Mensagem enviada/);
  });
});
