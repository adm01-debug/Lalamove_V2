import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { SaidaProtegidaProvider } from '../saida-protegida';
import { useSaidaProtegida } from '../saida-protegida-contexto';
import { useBloqueioDeSaida } from '@/hooks/useDirtyTracker';

function Tela({ sujo, aoDescartar }: { sujo: boolean; aoDescartar: () => void }) {
  useBloqueioDeSaida(sujo, aoDescartar);
  const { sairPara } = useSaidaProtegida();
  return (
    <button type="button" onClick={() => sairPara('/outra')}>
      ir para outra
    </button>
  );
}

function Destino() {
  const { pathname } = useLocation();
  return <p>estou em {pathname}</p>;
}

function montar(sujo: boolean) {
  const aoDescartar = vi.fn();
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
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    fireEvent.click(screen.getByRole('button', { name: /sair sem salvar/i }));
    // O `AlertDialogAction` e um `Close` do Radix e tira o alerta da tela antes
    // de rodar o `onClick`; o provider le o "descartar" do registro em ref, para
    // depender do que a tela gravou e nao do render antigo.
    expect(screen.queryByText(/sair desta tela/i)).toBeNull();
    expect(descartar).toHaveBeenCalledTimes(1);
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

  // Item 649 (UX-128): a guarda so existe para o que o usuario clica (menu,
  // FAB e atalho, que passam por `sairPara`). O redirecionamento que o proprio
  // formulario faz depois de salvar usa `navigate` e nunca abre o aviso.
  it('navegacao do proprio fluxo depois de salvar nao abre o aviso', async () => {
    function TelaQueSalva() {
      const [sujo, setSujo] = useState(true);
      useBloqueioDeSaida(sujo, () => {});
      const navegar = useNavigate();
      return (
        <button
          type="button"
          onClick={() => {
            setSujo(false);
            navegar('/outra', { replace: true });
          }}
        >
          salvar e voltar para a lista
        </button>
      );
    }
    render(
      <MemoryRouter initialEntries={['/atual']}>
        <SaidaProtegidaProvider>
          <Routes>
            <Route path="/atual" element={<TelaQueSalva />} />
            <Route path="/outra" element={<Destino />} />
          </Routes>
        </SaidaProtegidaProvider>
      </MemoryRouter>,
    );
    fireEvent.click(screen.getByRole('button', { name: /salvar e voltar para a lista/i }));
    expect(screen.queryByText(/sair desta tela/i)).toBeNull();
    expect(await screen.findByText('estou em /outra')).toBeTruthy();
  });
});
