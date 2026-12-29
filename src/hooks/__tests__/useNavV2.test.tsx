import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { NavV2Provider } from '../NavV2Provider';
import { useNavV2Ativa } from '../navV2Contexto';
import { useTransicaoDeRota } from '../useTransicaoDeRota';
import { RouteProgressBar } from '@/components/layout/RouteProgressBar';
import { concluirProgresso, iniciarProgresso } from '@/components/layout/route-progresso';
import { FLAG_NAV_V2, flagAtiva } from '@/lib/flags';

let linhaDaFlag: { name: string; is_enabled: boolean } | undefined;

vi.mock('@/hooks/useFeatureFlags', () => ({
  useFeatureFlag: (nome: string) => {
    const flag = linhaDaFlag && linhaDaFlag.name === nome ? linhaDaFlag : undefined;
    return { isEnabled: flag?.is_enabled ?? false, isLoading: false, flag };
  },
}));

beforeEach(() => {
  linhaDaFlag = undefined;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((consulta: string) => ({
      matches: false,
      media: consulta,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    })),
  });
});

afterEach(() => {
  concluirProgresso();
  delete (document as unknown as { startViewTransition?: unknown }).startViewTransition;
  delete document.documentElement.dataset.rotaAnimada;
  vi.restoreAllMocks();
});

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

function renderTela() {
  return render(
    <NavV2Provider>
      <MemoryRouter initialEntries={['/primeira']}>
        <Tela />
      </MemoryRouter>
    </NavV2Provider>,
  );
}

function instalarApiDeTransicao() {
  const startViewTransition = vi.fn((atualizar: () => void | Promise<void>) => {
    const concluida = Promise.resolve(atualizar());
    return { finished: concluida, ready: Promise.resolve(), updateCallbackDone: concluida, skipTransition: vi.fn() };
  });
  Object.defineProperty(document, 'startViewTransition', { value: startViewTransition, configurable: true, writable: true });
  return startViewTransition;
}

describe('flag nav-v2 (item 683)', () => {
  it('flagAtiva usa o padrao quando a linha nao existe e o valor do banco quando existe', () => {
    expect(flagAtiva(undefined, FLAG_NAV_V2, true)).toBe(true);
    expect(flagAtiva([], FLAG_NAV_V2, true)).toBe(true);
    expect(flagAtiva([{ id: '1', name: FLAG_NAV_V2, description: null, is_enabled: false, rules: {} }], FLAG_NAV_V2, true)).toBe(false);
    expect(flagAtiva([{ id: '1', name: FLAG_NAV_V2, description: null, is_enabled: true, rules: {} }], FLAG_NAV_V2, true)).toBe(true);
  });

  it('sem a linha no banco, nav-v2 fica ligada (nao regride quem ja usa)', () => {
    const { result } = renderHook(() => useNavV2Ativa(), { wrapper: NavV2Provider });
    expect(result.current).toBe(true);
  });

  it('com nav-v2 desligada no banco, a View Transition e a barra de progresso somem mas a navegacao funciona', async () => {
    linhaDaFlag = { name: FLAG_NAV_V2, is_enabled: false };
    const startViewTransition = instalarApiDeTransicao();

    render(
      <NavV2Provider>
        <RouteProgressBar />
      </NavV2Provider>,
    );
    act(() => { iniciarProgresso(); });
    await act(async () => { await new Promise((r) => setTimeout(r, 220)); });
    expect(screen.queryByRole('progressbar')).toBeNull();

    renderTela();
    expect(document.documentElement.dataset.rotaAnimada).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'ir-segunda' }));
    await waitFor(() => expect(screen.getByTestId('rota').textContent).toBe('/segunda'));
    expect(startViewTransition).not.toHaveBeenCalled();
  });

  it('com nav-v2 ligada no banco, a View Transition continua ativa', async () => {
    linhaDaFlag = { name: FLAG_NAV_V2, is_enabled: true };
    const startViewTransition = instalarApiDeTransicao();
    render(
      <NavV2Provider>
        <MemoryRouter initialEntries={['/primeira']}>
          <Tela />
        </MemoryRouter>
      </NavV2Provider>,
    );
    expect(document.documentElement.dataset.rotaAnimada).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'ir-segunda' }));
    expect(startViewTransition).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByTestId('rota').textContent).toBe('/segunda'));
  });
});
