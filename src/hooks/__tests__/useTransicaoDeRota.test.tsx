import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { useTransicaoDeRota } from '@/hooks/useTransicaoDeRota';
import { deveAnimarTrocaDeRota } from '@/lib/reducedMotion';

function Tela() {
  const navigate = useTransicaoDeRota();
  const { pathname } = useLocation();
  return (
    <div>
      <span data-testid="rota">{pathname}</span>
      <button type="button" onClick={() => navigate('/segunda')}>ir-segunda</button>
    </div>
  );
}

function montar() {
  return render(
    <MemoryRouter initialEntries={['/primeira']}>
      <Tela />
    </MemoryRouter>,
  );
}

/** Dublê da View Transitions API: roda o callback e resolve quando ele resolve. */
function instalarApiDeTransicao() {
  const chamadas: Array<{ concluida: Promise<void> }> = [];
  const startViewTransition = vi.fn((atualizar: () => void | Promise<void>) => {
    const concluida = Promise.resolve(atualizar());
    chamadas.push({ concluida });
    return {
      finished: concluida,
      ready: Promise.resolve(),
      updateCallbackDone: concluida,
      skipTransition: vi.fn(),
    };
  });
  Object.defineProperty(document, 'startViewTransition', {
    value: startViewTransition,
    configurable: true,
    writable: true,
  });
  return { startViewTransition, chamadas };
}

function mockarMatchMedia(reduzido: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((consulta: string) => ({
      matches: consulta.includes('prefers-reduced-motion: reduce') ? reduzido : false,
      media: consulta,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    })),
  });
}

afterEach(() => {
  delete (document as unknown as { startViewTransition?: unknown }).startViewTransition;
  delete document.documentElement.dataset.rotaAnimada;
  delete document.documentElement.dataset.reducedMotion;
  vi.restoreAllMocks();
});

describe('ux-060 — View Transitions na troca de rota', () => {
  it('sem suporte no navegador, navega direto e nao marca a rota como animada', async () => {
    mockarMatchMedia(false);
    montar();
    expect(document.documentElement.dataset.rotaAnimada).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'ir-segunda' }));
    await waitFor(() => expect(screen.getByTestId('rota').textContent).toBe('/segunda'));
    expect(document.documentElement.dataset.rotaAnimada).toBeUndefined();
  });

  it('com suporte, abre a transicao, marca o html e so libera a foto depois da rota nova pintada', async () => {
    mockarMatchMedia(false);
    const { startViewTransition, chamadas } = instalarApiDeTransicao();
    montar();
    expect(document.documentElement.dataset.rotaAnimada).toBe('true');

    fireEvent.click(screen.getByRole('button', { name: 'ir-segunda' }));
    expect(startViewTransition).toHaveBeenCalledTimes(1);

    await chamadas[0].concluida;
    // Quando o navegador tira a foto do estado novo, o conteudo ja e o da rota nova.
    expect(screen.getByTestId('rota').textContent).toBe('/segunda');
  });

  it('com reduced-motion escolhido em /preferences, nao usa a API e navega direto', async () => {
    mockarMatchMedia(false);
    document.documentElement.dataset.reducedMotion = 'on';
    const { startViewTransition } = instalarApiDeTransicao();
    montar();

    expect(document.documentElement.dataset.rotaAnimada).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'ir-segunda' }));
    await waitFor(() => expect(screen.getByTestId('rota').textContent).toBe('/segunda'));
    expect(startViewTransition).not.toHaveBeenCalled();
  });

  it('com o sistema pedindo menos movimento, nao usa a API e navega direto', async () => {
    mockarMatchMedia(true);
    const { startViewTransition } = instalarApiDeTransicao();
    montar();

    expect(document.documentElement.dataset.rotaAnimada).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'ir-segunda' }));
    await waitFor(() => expect(screen.getByTestId('rota').textContent).toBe('/segunda'));
    expect(startViewTransition).not.toHaveBeenCalled();
  });
});

describe('deveAnimarTrocaDeRota', () => {
  it('respeita a escolha explicita de /preferences e o padrao do sistema', () => {
    mockarMatchMedia(false);
    expect(deveAnimarTrocaDeRota()).toBe(true);

    document.documentElement.dataset.reducedMotion = 'on';
    expect(deveAnimarTrocaDeRota()).toBe(false);

    document.documentElement.dataset.reducedMotion = 'off';
    expect(deveAnimarTrocaDeRota()).toBe(true);

    delete document.documentElement.dataset.reducedMotion;
    mockarMatchMedia(true);
    expect(deveAnimarTrocaDeRota()).toBe(false);
  });
});
