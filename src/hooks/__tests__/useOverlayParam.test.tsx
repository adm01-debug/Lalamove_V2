import { describe, expect, it } from 'vitest';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useOverlayParam } from '@/hooks/useOverlayParam';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';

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


function SondaOverlay() {
  const [valor, , fechar] = useOverlayParam('pedido');
  const { search } = useLocation();
  return (
    <div>
      <span data-testid="busca-overlay">{search}</span>
      <Dialog open={!!valor} onOpenChange={(aberto) => { if (!aberto) fechar(); }}>
        <DialogContent>
          <DialogTitle>Detalhe do pedido</DialogTitle>
          <span data-testid="overlay-aberto">{valor}</span>
        </DialogContent>
      </Dialog>
    </div>
  );
}

describe('UX-150: Esc fecha o overlay e limpa o parametro', () => {
  it('pressionar Esc fecha o Dialog e remove ?pedido= da URL', () => {
    render(
      <MemoryRouter initialEntries={['/orders?pedido=ped-7&status=ON_GOING']}>
        <SondaOverlay />
      </MemoryRouter>,
    );
    expect(screen.getByTestId('overlay-aberto').textContent).toBe('ped-7');
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    expect(screen.queryByTestId('overlay-aberto')).toBeNull();
    const busca = screen.getByTestId('busca-overlay').textContent ?? '';
    expect(busca).not.toContain('pedido=');
    expect(busca).toContain('status=ON_GOING');
  });
});
