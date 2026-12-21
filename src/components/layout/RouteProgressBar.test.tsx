import { Suspense, lazy, type ReactElement } from 'react';
import { describe, expect, it, afterEach, vi } from 'vitest';
import { act, render, screen, waitFor } from '@testing-library/react';
import { FallbackDeRota, RouteProgressBar } from './RouteProgressBar';
import { ATRASO_BARRA_MS, concluirProgresso, iniciarProgresso } from './route-progresso';

let resolver: (valor: { default: () => ReactElement }) => void = () => {};
const PaginaLenta = lazy(
  () =>
    new Promise<{ default: () => ReactElement }>((resolve) => {
      resolver = resolve;
    }),
);

describe('FallbackDeRota + RouteProgressBar (itens 480 e 481)', () => {
  afterEach(() => {
    resolver = () => {};
  });

  it('mostra o esqueleto da rota e a barra enquanto carrega, e some quando o conteudo monta', async () => {
    render(
      <>
        <RouteProgressBar />
        <Suspense fallback={<FallbackDeRota pathname="/orders" />}>
          <PaginaLenta />
        </Suspense>
      </>,
    );

    const barra = await screen.findByRole('progressbar', { name: 'Carregando a tela' });
    expect(Number(barra.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
    expect(Number(barra.getAttribute('aria-valuenow'))).toBeLessThan(100);
    expect(screen.getByRole('status').getAttribute('data-esqueleto')).toBe('lista');

    resolver({ default: () => <h1>Pedidos</h1> });
    expect(await screen.findByRole('heading', { name: 'Pedidos' })).toBeTruthy();

    await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull(), { timeout: 2000 });
  });
});

describe('RouteProgressBar - UX-101 (atraso de 150 ms e anuncio ao leitor de tela)', () => {
  afterEach(() => {
    concluirProgresso();
    vi.useRealTimers();
  });

  it('nao pisca em troca rapida: some antes de 150 ms sem renderizar a barra', () => {
    vi.useFakeTimers();
    render(<RouteProgressBar />);
    iniciarProgresso();
    act(() => { vi.advanceTimersByTime(ATRASO_BARRA_MS - 10); });
    expect(screen.queryByRole('progressbar')).toBeNull();
    act(() => { concluirProgresso(); vi.advanceTimersByTime(500); });
    expect(screen.queryByRole('progressbar')).toBeNull();
  });

  it('aparece depois de 150 ms e e anunciada com aria-live=polite', () => {
    vi.useFakeTimers();
    render(<RouteProgressBar />);
    iniciarProgresso();
    act(() => { vi.advanceTimersByTime(ATRASO_BARRA_MS + 1); });
    const barra = screen.getByRole('progressbar', { name: 'Carregando a tela' });
    expect(barra.getAttribute('aria-live')).toBe('polite');
    expect(Number(barra.getAttribute('aria-valuenow'))).toBe(12);
  });
});
