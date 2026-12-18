import { afterEach, describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BackButton } from '@/components/ui/back-button';
import { NavigationHistoryProvider, OverlayStackProvider } from '@/hooks/navegacaoProviders';
import { ESTADO_VOLTA, ehVolta, estaVoltandoNoNavegador } from '@/lib/voltaNavegacao';

function RotaAtual() {
  const location = useLocation();
  return (
    <>
      <span data-testid="rota">{location.pathname}</span>
      <span data-testid="via">
        {(location.state as { via?: string } | null)?.via ?? ''}
      </span>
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
  afterEach(() => {
    window.history.replaceState(null, '');
  });

  it('ehVolta so aceita state.via = back', () => {
    expect(ehVolta(ESTADO_VOLTA)).toBe(true);
    expect(ehVolta({ via: 'menu' })).toBe(false);
    expect(ehVolta(null)).toBe(false);
    expect(ehVolta(undefined)).toBe(false);
  });

  it('le a marca de volta da entrada atual do historico', () => {
    window.history.replaceState({ usr: null }, '');
    expect(estaVoltandoNoNavegador()).toBe(false);
    window.history.replaceState({ usr: ESTADO_VOLTA }, '');
    expect(estaVoltandoNoNavegador()).toBe(true);
  });

  it('o botao Voltar navega para o pai marcando state.via = back', () => {
    montar('/cache-status');
    act(() => screen.getByRole('button', { name: /voltar/i }).click());
    expect(screen.getByTestId('rota').textContent).toBe('/settings');
    expect(screen.getByTestId('via').textContent).toBe('back');
  });

  it('entrada normal (aberta pelo menu) nao leva a marca de volta', () => {
    montar('/cache-status');
    expect(screen.getByTestId('via').textContent).toBe('');
  });
});
