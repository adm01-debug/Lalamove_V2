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

describe('RouteProgressBar (item 480)', () => {
  afterEach(() => {
    resolver = () => {};
  });

  it('aparece enquanto a rota carrega e some quando o conteudo monta', async () => {
    render(
      <>
        <RouteProgressBar />
        <Suspense fallback={<FallbackDeRota />}>
          <PaginaLenta />
        </Suspense>
      </>,
    );

    const barra = await screen.findByRole('progressbar', { name: 'Carregando a tela' });
    expect(Number(barra.getAttribute('aria-valuenow'))).toBeGreaterThan(0);
    expect(Number(barra.getAttribute('aria-valuenow'))).toBeLessThan(100);

    resolver({ default: () => <h1>Pedidos</h1> });
    expect(await screen.findByRole('heading', { name: 'Pedidos' })).toBeTruthy();

    await waitFor(() => expect(screen.queryByRole('progressbar')).toBeNull(), { timeout: 2000 });
  });
});
