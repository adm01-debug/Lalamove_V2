import { describe, expect, it, vi, beforeEach } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@/components/ui/tooltip';
import { BackButton } from '@/components/ui/back-button';
import { NavigationHistoryProvider, OverlayStackProvider } from '@/hooks/navegacaoProviders';
import { VoltarBloqueadoProvider } from '@/components/layout/voltar-bloqueado';
import { ExperimentosContext } from '@/hooks/experimentoContexto';
import {
  atribuirExperimento,
  EXPERIMENTO_ROTULO_VOLTAR,
  VARIANTES_ROTULO_VOLTAR,
} from '@/lib/experiment';
import { tituloDaRota } from '@/routes/route-config';

const trackNavigation = vi.fn();
const marcarVia = vi.fn();

vi.mock('@/services/navigationTelemetry', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/services/navigationTelemetry')>();
  return {
    ...real,
    trackNavigation: (...args: unknown[]) => trackNavigation(...args),
  };
});
vi.mock('@/hooks/useRegistroDeNavegacao', async (importOriginal) => {
  const real = await importOriginal<typeof import('@/hooks/useRegistroDeNavegacao')>();
  return { ...real, marcarVia: (...args: unknown[]) => marcarVia(...args) };
});

function usuarioComBraco(indice: number): string {
  for (let i = 0; i < 500; i += 1) {
    const id = `00000000-0000-4000-8000-${String(i).padStart(12, '0')}`;
    const atr = atribuirExperimento(EXPERIMENTO_ROTULO_VOLTAR, VARIANTES_ROTULO_VOLTAR, id);
    if (atr?.indice === indice) return id;
  }
  throw new Error(`nenhum usuario no braco ${indice}`);
}

function montar(userId: string) {
  return render(
    <MemoryRouter initialEntries={['/cache-status']}>
      <ExperimentosContext.Provider value={{ userId, atribuicoes: [], registrar: () => {} }}>
        <TooltipProvider>
          <NavigationHistoryProvider>
            <OverlayStackProvider>
              <VoltarBloqueadoProvider>
                <BackButton />
              </VoltarBloqueadoProvider>
            </OverlayStackProvider>
          </NavigationHistoryProvider>
        </TooltipProvider>
      </ExperimentosContext.Provider>
    </MemoryRouter>,
  );
}

const destinoLabel = tituloDaRota('/settings').title;

describe('BackButton — experimento do rotulo (etapa 179 / UX-179)', () => {
  beforeEach(() => {
    trackNavigation.mockReset();
    marcarVia.mockReset();
  });

  it('braco A (icone) mantem so a seta e marca o via com o braco', () => {
    montar(usuarioComBraco(0));
    const link = screen.getByRole('link', { name: new RegExp(`voltar para ${destinoLabel}`, 'i') });
    expect(link.textContent).not.toContain('Voltar para');
    act(() => link.click());
    expect(marcarVia).toHaveBeenCalledWith('back-button|back-button-label=icone');
    expect(trackNavigation).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'back_click',
        from_path: '/cache-status',
        via: 'back-button|back-button-label=icone',
        variante: 'back-button-label: icone',
      }),
    );
  });

  it('braco B (icone+texto) mostra "Voltar para <destino>" no botao', () => {
    montar(usuarioComBraco(1));
    const link = screen.getByRole('link', { name: `Voltar para ${destinoLabel}` });
    expect(link.textContent).toContain(`Voltar para ${destinoLabel}`);
    act(() => link.click());
    expect(marcarVia).toHaveBeenCalledWith('back-button|back-button-label=icone+texto');
    expect(trackNavigation).toHaveBeenCalledWith(
      expect.objectContaining({
        event: 'back_click',
        via: 'back-button|back-button-label=icone+texto',
        variante: 'back-button-label: icone + texto',
      }),
    );
  });
});
