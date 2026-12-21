import { describe, expect, it } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BackButton } from '@/components/ui/back-button';
import { NavigationHistoryProvider, OverlayStackProvider } from '@/hooks/navegacaoProviders';
import { VoltarBloqueadoProvider } from '@/components/layout/voltar-bloqueado';
import { useBloquearVoltar } from '@/components/layout/voltar-bloqueado-contexto';

function RotaAtual() {
  const { pathname } = useLocation();
  return <span data-testid="rota">{pathname}</span>;
}

function Trava({ travado, motivo }: { travado: boolean; motivo?: string }) {
  useBloquearVoltar(travado, motivo);
  return null;
}

function montar(trava?: { travado: boolean; motivo?: string }, rota = '/cache-status') {
  return render(
    <MemoryRouter initialEntries={[rota]}>
      <TooltipProvider>
        <NavigationHistoryProvider>
          <OverlayStackProvider>
            <VoltarBloqueadoProvider>
              {trava ? <Trava travado={trava.travado} motivo={trava.motivo} /> : null}
              <BackButton />
              <RotaAtual />
            </VoltarBloqueadoProvider>
          </OverlayStackProvider>
        </NavigationHistoryProvider>
      </TooltipProvider>
    </MemoryRouter>,
  );
}

describe('Voltar como <a href> e bloqueio durante operacao (itens 611 e 612)', () => {
  it('item 612: o Voltar e um link real com href do destino, para Ctrl+clique abrir em nova aba', () => {
    montar();
    const link = screen.getByRole('link', { name: /voltar/i });
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('/settings');
  });

  it('item 611: com operacao em andamento o Voltar fica disabled e nao navega', () => {
    montar({ travado: true, motivo: 'Aguarde a cotacao terminar' });
    const botao = screen.getByRole('button', { name: /voltar/i });
    expect((botao as HTMLButtonElement).disabled).toBe(true);
    expect(botao.getAttribute('title')).toBe('Aguarde a cotacao terminar');
    act(() => botao.click());
    expect(screen.getByTestId('rota').textContent).toBe('/cache-status');
  });

  it('item 611: sem bloqueio o link volta para o pai', () => {
    montar({ travado: false });
    const link = screen.getByRole('link', { name: /voltar/i });
    act(() => link.click());
    expect(screen.getByTestId('rota').textContent).toBe('/settings');
  });
});
