import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SaidaProtegidaProvider, useSaidaProtegida } from '../saida-protegida';
import { useBloqueioDeSaida } from '@/hooks/useDirtyTracker';

function Tela({ sujo, aoDescartar }: { sujo: boolean; aoDescartar: () => void }) {
  (window as any).__probe = () => console.log("PROBE CALLS", (aoDescartar as any).mock?.calls?.length, aoDescartar === aoDescartar);
  useBloqueioDeSaida(sujo, aoDescartar);
  const { sairPara } = useSaidaProtegida();
  const [contador, setContador] = useState(0);
  return (
    <>
      <button type="button" onClick={() => sairPara('/outra')}>
        ir para outra
      </button>
      <button type="button" onClick={() => setContador((c) => c + 1)}>
        redesenhar {contador}
      </button>
    </>
  );
}

function Destino() {
  const { pathname } = useLocation();
  return <p>estou em {pathname}</p>;
}

function montar(sujo: boolean, aoDescartar = vi.fn()) {
  render(
    <MemoryRouter initialEntries={['/atual']}>
      <SaidaProtegidaProvider>
        <Routes>
          <Route path="/atual" element={<Tela sujo={sujo} aoDescartar={aoDescartar} />} />
          <Route path="/outra" element={<Destino />} />
        </Routes>
      </SaidaProtegidaProvider>
    </MemoryRouter>,
  );
  return aoDescartar;
}

describe('SaidaProtegidaProvider (item 278)', () => {
  it('sem formulario sujo navega direto, sem perguntar', () => {
    montar(false);
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    expect(screen.queryByText(/sair desta tela/i)).toBeNull();
    expect(screen.getByText('estou em /outra')).toBeTruthy();
  });

  it('com formulario sujo pergunta antes de trocar de tela', () => {
    const descartar = montar(true);
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    expect(screen.getByText(/sair desta tela/i)).toBeTruthy();
    expect(screen.queryByText('estou em /outra')).toBeNull();
    expect(descartar).not.toHaveBeenCalled();
  });

  it('continuar editando mantem o usuario na tela e preserva o dado', () => {
    const descartar = montar(true);
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    fireEvent.click(screen.getByRole('button', { name: /continuar editando/i }));
    expect(screen.queryByText(/sair desta tela/i)).toBeNull();
    expect(screen.queryByText('estou em /outra')).toBeNull();
    expect(descartar).not.toHaveBeenCalled();
  });

  it('sair sem salvar descarta o formulario e conclui a navegacao', async () => {
    const descartar = montar(true);
    (globalThis as any).__dbg = () => (window as any).__probe?.();
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    fireEvent.click(screen.getByRole('button', { name: /sair sem salvar/i }));
    // O `AlertDialogAction` e um `Close` do Radix: o alerta sai do DOM antes de
    // rodar o `onClick`, entao o provider le o "descartar" da tela pelo registro
    // em ref, nao pelo estado do React (que ainda estaria no render antigo).
    await waitFor(() => expect(descartar).toHaveBeenCalledTimes(1));
    expect(await screen.findByText('estou em /outra')).toBeTruthy();
  });

  it('continuar editando nao navega e libera a escolha de novo', async () => {
    montar(true);
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    fireEvent.click(screen.getByRole('button', { name: /continuar editando/i }));
    await waitFor(() => expect(screen.queryByText(/sair desta tela/i)).toBeNull());
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    expect(await screen.findByText(/sair desta tela/i)).toBeTruthy();
  });

  it('tela que deixou de estar suja libera a saida', () => {
    const aoDescartar = vi.fn();
    const { rerender } = render(
      <MemoryRouter initialEntries={['/atual']}>
        <SaidaProtegidaProvider>
          <Routes>
            <Route path="/atual" element={<Tela sujo aoDescartar={aoDescartar} />} />
            <Route path="/outra" element={<Destino />} />
          </Routes>
        </SaidaProtegidaProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    expect(screen.getByText(/sair desta tela/i)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /continuar editando/i }));

    rerender(
      <MemoryRouter initialEntries={['/atual']}>
        <SaidaProtegidaProvider>
          <Routes>
            <Route path="/atual" element={<Tela sujo={false} aoDescartar={aoDescartar} />} />
            <Route path="/outra" element={<Destino />} />
          </Routes>
        </SaidaProtegidaProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    expect(screen.queryByText(/sair desta tela/i)).toBeNull();
  });
});
