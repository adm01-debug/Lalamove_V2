import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { Plus } from 'lucide-react';
import { HeaderActionsProvider } from '../HeaderActionsProvider';
import { useHeaderActions, useHeaderActionsLista, type HeaderAction } from '../header-actions-contexto';

function Consumidor({ acoes }: { acoes: HeaderAction[] }) {
  useHeaderActions(acoes);
  return null;
}

function Lista() {
  const acoes = useHeaderActionsLista();
  return (
    <div data-testid="lista">
      {acoes.map((acao) => (
        <button key={acao.label} onClick={acao.onClick}>{acao.label}</button>
      ))}
    </div>
  );
}

describe('useHeaderActions (item 633 / UX-081)', () => {
  it('registra acoes da tela e limpa ao desmontar', () => {
    const onClick = vi.fn();
    const { rerender } = render(
      <HeaderActionsProvider>
        <Lista />
        <Consumidor acoes={[{ label: 'Novo Pedido', icon: Plus, onClick, variant: 'gradient' }]} />
      </HeaderActionsProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Novo Pedido' }));
    expect(onClick).toHaveBeenCalledTimes(1);

    rerender(
      <HeaderActionsProvider>
        <Lista />
      </HeaderActionsProvider>,
    );
    expect(screen.queryByRole('button', { name: 'Novo Pedido' })).toBeNull();
    expect(screen.getByTestId('lista').children).toHaveLength(0);
  });

  it('atualiza a acao quando o handler muda, sem duplicar', () => {
    const primeiro = vi.fn();
    const segundo = vi.fn();
    const { rerender } = render(
      <HeaderActionsProvider>
        <Lista />
        <Consumidor acoes={[{ label: 'Exportar', onClick: primeiro }]} />
      </HeaderActionsProvider>,
    );
    rerender(
      <HeaderActionsProvider>
        <Lista />
        <Consumidor acoes={[{ label: 'Exportar', onClick: segundo }]} />
      </HeaderActionsProvider>,
    );

    expect(screen.getAllByRole('button', { name: 'Exportar' })).toHaveLength(1);
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));
    expect(primeiro).not.toHaveBeenCalled();
    expect(segundo).toHaveBeenCalledTimes(1);
  });

  it('preserva acoes de duas telas montadas na ordem de registro', () => {
    act(() => {
      render(
        <HeaderActionsProvider>
          <Consumidor acoes={[{ label: 'Primeira', onClick: () => {} }]} />
          <Consumidor acoes={[{ label: 'Segunda', onClick: () => {} }]} />
          <Lista />
        </HeaderActionsProvider>,
      );
    });
    const botoes = screen.getAllByRole('button').map((b) => b.textContent);
    expect(botoes).toEqual(['Primeira', 'Segunda']);
  });
});
