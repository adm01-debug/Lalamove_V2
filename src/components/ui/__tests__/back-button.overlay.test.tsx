import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BackButton } from '@/components/ui/back-button';
import { OverlayStackProvider } from '@/hooks/navegacaoProviders';
import { useOverlayRegistrado } from '@/hooks/navegacao';

function RotaAtual() {
  const { pathname } = useLocation();
  return <span data-testid="rota">{pathname}</span>;
}

function OverlayAberto({ fechar }: { fechar: () => void }) {
  useOverlayRegistrado(true, fechar);
  return null;
}

function montar(rota: string, overlay?: () => void) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <OverlayStackProvider>
          {overlay ? <OverlayAberto fechar={overlay} /> : null}
          <BackButton />
          <RotaAtual />
        </OverlayStackProvider>
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('BackButton + overlay (UX-028)', () => {
  it('com overlay aberto fecha o overlay e nao navega', () => {
    const fechar = vi.fn();
    montar('/orders', fechar);
    act(() => screen.getByRole('button', { name: /voltar/i }).click());
    expect(fechar).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('rota').textContent).toBe('/orders');
  });

  it('sem overlay navega para o destino hierarquico', () => {
    montar('/orders');
    act(() => screen.getByRole('button', { name: /voltar/i }).click());
    expect(screen.getByTestId('rota').textContent).toBe('/');
  });
});
