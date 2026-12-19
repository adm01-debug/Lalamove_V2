import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { lazy } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { NavigationHistoryProvider } from '@/hooks/navegacaoProviders';
import { RouteLoadingGuard, TIMEOUT_CARREGAMENTO_MS } from './RouteLoadingGuard';

const Nunca = lazy(() => new Promise<{ default: React.ComponentType }>(() => {}));

function Destino() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <p>destino: {pathname}</p>
      <button onClick={() => navigate('/travada')}>abrir travada</button>
    </>
  );
}

function montar(rotaInicial = '/reports/advanced') {
  return render(
    <MemoryRouter initialEntries={['/reports', rotaInicial]} initialIndex={1}>
      <Routes>
        <Route path="/reports" element={<Destino />} />
        <Route path="/reports/advanced" element={<Destino />} />
      </Routes>
    </MemoryRouter>,
  );
}

function Filtro() {
  const { search } = useLocation();
  const [, setParams] = useSearchParams();
  return (
    <>
      <p>filtro: {search}</p>
      <button onClick={() => setParams({ status: 'APPROVED' })}>filtrar</button>
    </>
  );
}

function montarTravada(timeoutMs?: number) {
  const renderizado = render(
    <MemoryRouter initialEntries={['/reports']}>
      <NavigationHistoryProvider>
        <Routes>
          <Route path="/reports" element={<Destino />} />
          <Route
            path="/travada"
            element={
              <RouteLoadingGuard timeoutMs={timeoutMs}>
                <Nunca />
              </RouteLoadingGuard>
            }
          />
        </Routes>
      </NavigationHistoryProvider>
    </MemoryRouter>,
  );
  fireEvent.click(screen.getByText('abrir travada'));
  return renderizado;
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('RouteLoadingGuard (item 483)', () => {
  it('espera 10s antes de desistir e mostra Tentar de novo e Voltar para o pai', () => {
    montar('/reports/advanced');
    // Sem rota travada: o conteudo carrega e o aviso nao aparece.
    expect(screen.getByText('destino: /reports/advanced')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(TIMEOUT_CARREGAMENTO_MS + 100);
    });
    expect(screen.queryByText('A tela demorou para carregar')).toBeNull();
  });

  it('rota que nao carrega vira cartao de erro com Voltar para o pai', () => {
    montarTravada();
    expect(screen.queryByText('A tela demorou para carregar')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(TIMEOUT_CARREGAMENTO_MS + 100);
    });
    expect(screen.getByText('A tela demorou para carregar')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Tentar de novo/ })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Voltar para/ }));
    // /travada nao tem pai; o anterior visto pela guarda foi /reports.
    expect(screen.getByText('destino: /reports')).toBeTruthy();
    expect(screen.queryByText('A tela demorou para carregar')).toBeNull();
  });

  it('navegar so mudando a query nao expira o temporizador com a tela ja montada', () => {
    render(
      <MemoryRouter initialEntries={['/orders']}>
        <NavigationHistoryProvider>
          <Routes>
            <Route
              path="/orders"
              element={
                <RouteLoadingGuard>
                  <Filtro />
                </RouteLoadingGuard>
              }
            />
          </Routes>
        </NavigationHistoryProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByText('filtrar'));
    expect(screen.getByText('filtro: ?status=APPROVED')).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(TIMEOUT_CARREGAMENTO_MS + 100);
    });
    expect(screen.queryByText('A tela demorou para carregar')).toBeNull();
    expect(screen.getByText('filtro: ?status=APPROVED')).toBeTruthy();
  });

  it('Tentar de novo reinicia o carregamento e o temporizador', () => {
    montarTravada(50);
    act(() => {
      vi.advanceTimersByTime(60);
    });
    expect(screen.getByText('A tela demorou para carregar')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tentar de novo/ }));
    expect(screen.queryByText('A tela demorou para carregar')).toBeNull();
    act(() => {
      vi.advanceTimersByTime(60);
    });
    expect(screen.getByText('A tela demorou para carregar')).toBeTruthy();
  });
});
