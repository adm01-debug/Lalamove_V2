import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BackButton } from '@/components/ui/back-button';
import { NavigationHistoryProvider, OverlayStackProvider } from '@/hooks/navegacaoProviders';
import { ESTADO_VOLTA, ehVolta } from '@/lib/voltaNavegacao';
import { estaVoltando, useMarcarVoltaDeNavegacao } from '@/hooks/useVoltaDeNavegacao';

function RotaAtual() {
  const location = useLocation();
  useMarcarVoltaDeNavegacao();
  return (
    <>
      <span data-testid="rota">{location.pathname}</span>
      <span data-testid="via">{String((location.state as { via?: string } | null)?.via ?? '')}</span>
    </>
  );
}

function montar(rota: string) {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <NavigationHistoryProvider>
          <OverlayStackProvider>
            <BackButton />
            <RotaAtual />
          </OverlayStackProvider>
        </NavigationHistoryProvider>
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('Voltar sem repetir requisicao (item 609 / UX-033)', () => {
  it('ehVolta so aceita state.via = back', () => {
    expect(ehVolta(ESTADO_VOLTA)).toBe(true);
    expect(ehVolta({ via: 'menu' })).toBe(false);
    expect(ehVolta(null)).toBe(false);
    expect(ehVolta(undefined)).toBe(false);
  });

  it('o botao Voltar navega para o pai marcando state.via = back', () => {
    montar('/cache-status');
    act(() => screen.getByRole('button', { name: /voltar/i }).click());
    expect(screen.getByTestId('rota').textContent).toBe('/settings');
    expect(screen.getByTestId('via').textContent).toBe('back');
    expect(estaVoltando()).toBe(true);
  });

  it('entrada normal (aberta pelo menu) nao e marcada como volta', () => {
    montar('/cache-status');
    expect(screen.getByTestId('via').textContent).toBe('');
    expect(estaVoltando()).toBe(false);
  });
});
