import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { useScrollRestoration } from '../useScrollRestoration';

function TelaDeTeste() {
  useScrollRestoration();
  const navigate = useNavigate();
  return (
    <>
      <div id="main-content" data-testid="main" />
      <button onClick={() => navigate('/lista')}>lista</button>
      <button onClick={() => navigate('/detalhe')}>detalhe</button>
      <button onClick={() => navigate(-1)}>voltar</button>
    </>
  );
}

function renderizar(entrada = '/lista') {
  return render(
    <MemoryRouter initialEntries={[entrada]}>
      <TelaDeTeste />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  sessionStorage.clear();
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', () => {});
  Element.prototype.scrollTo = function scrollToFake(this: HTMLElement, _x: number, y: number) {
    this.scrollTop = y;
  } as typeof Element.prototype.scrollTo;
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('useScrollRestoration (item 482)', () => {
  it('guarda a rolagem da lista e devolve a mesma posicao no Voltar (POP)', async () => {
    renderizar();
    const main = screen.getByTestId('main');
    main.scrollTop = 640;
    fireEvent.scroll(main);

    fireEvent.click(screen.getByText('detalhe'));
    await waitFor(() => expect(main.scrollTop).toBe(0));

    main.scrollTop = 120;
    fireEvent.scroll(main);
    fireEvent.click(screen.getByText('voltar'));

    await waitFor(() => expect(main.scrollTop).toBe(640));
  });

  it('tela aberta por PUSH comeca no topo mesmo que ja tenha posicao guardada', async () => {
    renderizar();
    const main = screen.getByTestId('main');
    main.scrollTop = 500;
    fireEvent.scroll(main);

    fireEvent.click(screen.getByText('detalhe'));
    await waitFor(() => expect(main.scrollTop).toBe(0));
    fireEvent.click(screen.getByText('lista'));
    await waitFor(() => expect(main.scrollTop).toBe(0));
  });
});
