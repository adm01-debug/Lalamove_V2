import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useOverlayParam } from '@/hooks/useOverlayParam';

function Sonda() {
  const [valor, abrir, fechar] = useOverlayParam('motorista');
  const { search } = useLocation();
  return (
    <div>
      <span data-testid="valor">{valor ?? 'nenhum'}</span>
      <span data-testid="busca">{search}</span>
      <button type="button" onClick={() => abrir('drv-9')}>abrir</button>
      <button type="button" onClick={fechar}>fechar</button>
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

describe('useOverlayParam (UX-149)', () => {
  it('le o id da URL', () => {
    montar('/drivers?motorista=drv-1');
    expect(screen.getByTestId('valor').textContent).toBe('drv-1');
  });

  it('sem o parametro devolve null', () => {
    montar('/drivers?status=APPROVED');
    expect(screen.getByTestId('valor').textContent).toBe('nenhum');
  });

  it('abrir define o parametro e preserva os filtros', () => {
    montar('/drivers?status=APPROVED');
    act(() => {
      screen.getByRole('button', { name: 'abrir' }).click();
    });
    expect(screen.getByTestId('valor').textContent).toBe('drv-9');
    const busca = screen.getByTestId('busca').textContent ?? '';
    expect(busca).toContain('status=APPROVED');
    expect(busca).toContain('motorista=drv-9');
  });

  it('fechar remove so o parametro do overlay', () => {
    montar('/drivers?status=APPROVED&motorista=drv-9&highlight=abc');
    act(() => {
      screen.getByRole('button', { name: 'fechar' }).click();
    });
    expect(screen.getByTestId('valor').textContent).toBe('nenhum');
    const busca = screen.getByTestId('busca').textContent ?? '';
    expect(busca).toContain('status=APPROVED');
    expect(busca).toContain('highlight=abc');
    expect(busca).not.toContain('motorista=');
  });
});
