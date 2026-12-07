import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { CardBoundary } from '../CardBoundary';

/**
 * Etapa 103: um painel que quebra não pode derrubar os outros cartões do
 * dashboard, e a falha oferece nova tentativa só daquele painel.
 */
vi.mock('@/services/errorMonitoring', () => ({ captureError: vi.fn() }));
vi.mock('@/utils/logger', () => ({
  logger: { error: vi.fn(), warn: vi.fn(), info: vi.fn(), debug: vi.fn() },
}));

function Explode({ falhar }: { falhar: boolean }) {
  if (falhar) throw new Error('falha do painel');
  return <p>conteudo do painel</p>;
}

beforeEach(() => {
  // O boundary captura o erro de proposito; o React ainda loga no console.
  vi.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('etapa 103 — painel isolado', () => {
  it('erro em um painel mantém os vizinhos na tela', () => {
    render(
      <div>
        <CardBoundary name="painel quebrado">
          <Explode falhar />
        </CardBoundary>
        <CardBoundary name="painel vizinho">
          <Explode falhar={false} />
        </CardBoundary>
      </div>,
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    expect(screen.getByText(/painel quebrado/)).toBeTruthy();
    expect(screen.getByText('conteudo do painel')).toBeTruthy();
  });

  it('nomeia o painel que falhou e oferece nova tentativa', () => {
    render(
      <CardBoundary name="mapa ao vivo">
        <Explode falhar />
      </CardBoundary>,
    );

    expect(screen.getByText(/O painel .*mapa ao vivo.* não pôde ser exibido/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tentar novamente/ })).toBeTruthy();
  });

  it('nova tentativa remonta o painel e ele volta a renderizar', () => {
    let falhar = true;
    function Instavel() {
      if (falhar) throw new Error('falhou ate a nova tentativa');
      return <p>voltou</p>;
    }

    render(
      <CardBoundary name="instavel">
        <Instavel />
      </CardBoundary>,
    );

    expect(screen.getByRole('alert')).toBeTruthy();
    falhar = false;
    fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/ }));

    expect(screen.getByText('voltou')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });
});
