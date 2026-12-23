import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BackButton } from '@/components/ui/back-button';
import { NavigationHistoryProvider, OverlayStackProvider } from '@/hooks/navegacaoProviders';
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
    montar('/system-health-expanded', fechar);
    act(() => screen.getByRole('link', { name: /voltar/i }).click());
    expect(fechar).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId('rota').textContent).toBe('/system-health-expanded');
  });

  it('sem overlay navega para o pai declarado no route-config', () => {
    montar('/system-health-expanded');
    act(() => screen.getByRole('link', { name: /voltar/i }).click());
    expect(screen.getByTestId('rota').textContent).toBe('/system-health');
  });

  it('UX-023: tela raiz sem anterior nao mostra Voltar', () => {
    montar('/orders');
    expect(screen.queryByRole('link', { name: /voltar/i })).toBeNull();
  });
});

describe('BackButton + navegacao (UX-023/034)', () => {
  function montarRota(rota: string, label?: string) {
    return render(
      <MemoryRouter initialEntries={[rota]}>
        <TooltipProvider>
          <NavigationHistoryProvider>
            <OverlayStackProvider>
              <BackButton label={label} showLabel={Boolean(label)} />
              <RotaAtual />
            </OverlayStackProvider>
          </NavigationHistoryProvider>
        </TooltipProvider>
      </MemoryRouter>,
    );
  }

  it('nao aparece em tela raiz, sem pai no route-config', () => {
    montarRota('/dashboard');
    expect(screen.queryByRole('link', { name: /voltar/i })).toBeNull();
  });

  it('aparece em tela filha e volta para o pai declarado', () => {
    montarRota('/cache-status');
    act(() => screen.getByRole('link', { name: /voltar/i }).click());
    expect(screen.getByTestId('rota').textContent).toBe('/settings');
  });

  it('com rotulo visivel, o leitor de tela ouve o destino', () => {
    montarRota('/cache-status', 'Voltar para Configuracoes');
    expect(screen.getByRole('link', { name: /voltar para configuracoes/i })).toBeTruthy();
  });

  // Itens 610 (UX-036) e 606 (UX-024).
  it('sem rotulo visivel o botao anuncia o destino real, nao "pagina anterior"', () => {
    montarRota('/cache-status');
    const botao = screen.getByRole('link', { name: /voltar/i });
    expect(botao.getAttribute('aria-label')).toBe('Voltar para Configurações');
    expect(botao.getAttribute('aria-label')).not.toMatch(/página anterior/);
  });

  it('o botao declara o atalho de Voltar em aria-keyshortcuts', () => {
    montarRota('/cache-status');
    const botao = screen.getByRole('link', { name: /voltar/i });
    expect(botao.getAttribute('aria-keyshortcuts')).toMatch(/^(Alt|Meta)\+ArrowLeft$/);
  });
});

describe('BackButton + navegacao (UX-023/034)', () => {
  function montarRota(rota: string, label?: string) {
    return render(
      <MemoryRouter initialEntries={[rota]}>
        <TooltipProvider>
          <NavigationHistoryProvider>
            <OverlayStackProvider>
              <BackButton label={label} showLabel={Boolean(label)} />
              <RotaAtual />
            </OverlayStackProvider>
          </NavigationHistoryProvider>
        </TooltipProvider>
      </MemoryRouter>,
    );
  }

  it('nao aparece em tela raiz, sem pai no route-config', () => {
    montarRota('/dashboard');
    expect(screen.queryByRole('button', { name: /voltar/i })).toBeNull();
  });

  it('aparece em tela filha e volta para o pai declarado', () => {
    montarRota('/cache-status');
    act(() => screen.getByRole('button', { name: /voltar/i }).click());
    expect(screen.getByTestId('rota').textContent).toBe('/settings');
  });

  it('com rotulo visivel, o leitor de tela ouve o destino', () => {
    montarRota('/cache-status', 'Voltar para Configuracoes');
    expect(screen.getByRole('button', { name: /voltar para configuracoes/i })).toBeTruthy();
  });
});
