import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useHighlightParam } from '@/hooks/useHighlightParam';

function Sonda() {
  const { highlightId, clearHighlight } = useHighlightParam();
  const { search } = useLocation();
  return (
    <div>
      <span data-testid="id">{highlightId ?? 'nenhum'}</span>
      <span data-testid="busca">{search}</span>
      <button type="button" onClick={clearHighlight}>limpar</button>
    </div>
  );
}

function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <Sonda />
    </MemoryRouter>,
  );
}

describe('useHighlightParam (UX-146)', () => {
  it('entrega o id que a busca global coloca em ?highlight=', () => {
    montar('/orders?highlight=abc-123');
    expect(screen.getByTestId('id').textContent).toBe('abc-123');
  });

  it('sem o parâmetro devolve null', () => {
    montar('/orders?q=teste');
    expect(screen.getByTestId('id').textContent).toBe('nenhum');
  });

  it('clearHighlight remove só o highlight e preserva os outros filtros', () => {
    montar('/orders?status=COMPLETED&highlight=abc-123&page=3');
    act(() => {
      screen.getByRole('button', { name: 'limpar' }).click();
    });
    expect(screen.getByTestId('id').textContent).toBe('nenhum');
    const busca = screen.getByTestId('busca').textContent ?? '';
    expect(busca).toContain('status=COMPLETED');
    expect(busca).toContain('page=3');
    expect(busca).not.toContain('highlight');
  });
});
