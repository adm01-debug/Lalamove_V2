import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ErrorBoundary } from './ErrorBoundary';

vi.mock('@/utils/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn() },
}));

let falhar = true;
function PaginaQuebrada() {
  if (falhar) throw new Error('falha controlada da rota');
  return <p>conteudo da rota</p>;
}

describe('Etapa 175 - ErrorBoundary por rota', () => {
  beforeEach(() => {
    falhar = true;
    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mostra o cartao da rota, nao a tela cheia da app', () => {
    render(
      <div>
        <p>menu lateral</p>
        <ErrorBoundary scope="/relatorios">
          <PaginaQuebrada />
        </ErrorBoundary>
      </div>,
    );

    expect(screen.getByText('Esta tela falhou')).toBeTruthy();
    // O layout em volta sobrevive: o boundary nao engoliu a app inteira.
    expect(screen.getByText('menu lateral')).toBeTruthy();
    expect(screen.queryByText('Ops! Algo deu errado')).toBeNull();
  });

  it('sem scope mantem o fallback de tela cheia (boundary raiz)', () => {
    render(
      <ErrorBoundary>
        <PaginaQuebrada />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Ops! Algo deu errado')).toBeTruthy();
  });

  it('a rota protegida por boundary volta a renderizar quando o erro e corrigido', () => {
    const { rerender } = render(
      <ErrorBoundary scope="/relatorios">
        <PaginaQuebrada />
      </ErrorBoundary>,
    );
    expect(screen.getByText('Esta tela falhou')).toBeTruthy();

    falhar = false;
    rerender(
      <ErrorBoundary scope="/relatorios" key="recarregada">
        <PaginaQuebrada />
      </ErrorBoundary>,
    );
    expect(screen.getByText('conteudo da rota')).toBeTruthy();
  });

  it('item 483: cartao de rota oferece Tentar de novo e Voltar para o destino', () => {
    const aoVoltar = vi.fn();
    render(
      <ErrorBoundary scope="/reports/advanced" rotuloVoltar="Voltar para Relatórios" aoVoltar={aoVoltar}>
        <PaginaQuebrada />
      </ErrorBoundary>,
    );
    expect(screen.getByRole('button', { name: /Tentar de novo/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar para Relatórios' }));
    expect(aoVoltar).toHaveBeenCalledTimes(1);
  });
});
