import { describe, expect, it, vi, beforeEach } from 'vitest';

const toastError = vi.fn();
vi.mock('sonner', () => ({ toast: { error: (...args: unknown[]) => toastError(...args) } }));

const { toastErroComRetry } = await import('./toastErroComRetry');

describe('toastErroComRetry (item 132)', () => {
  beforeEach(() => toastError.mockClear());

  it('mostra a causa e o botao que repete a acao', () => {
    const tentarDeNovo = vi.fn();
    toastErroComRetry('Falha ao dispensar alerta.', 'timeout', tentarDeNovo);

    expect(toastError).toHaveBeenCalledTimes(1);
    const [titulo, opcoes] = toastError.mock.calls[0];
    expect(titulo).toBe('Falha ao dispensar alerta.');
    expect(opcoes.description).toBe('timeout');
    expect(opcoes.action.label).toBe('Tentar de novo');
    opcoes.action.onClick();
    expect(tentarDeNovo).toHaveBeenCalledTimes(1);
  });

  it('sem acao a ser repetida nao inventa botao', () => {
    toastErroComRetry('Erro ao carregar');
    expect(toastError.mock.calls[0][1].action).toBeUndefined();
  });
});
