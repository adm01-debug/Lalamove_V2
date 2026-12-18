import { Suspense, lazy, type ReactElement } from 'react';
import { describe, expect, it, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { FallbackDeRota, RouteProgressBar } from './RouteProgressBar';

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
