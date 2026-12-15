import { useCallback } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { SaidaProtegidaProvider, useSaidaProtegida } from '../saida-protegida';
import { useBloqueioDeSaida } from '@/hooks/useDirtyTracker';

function Tela({ sujo, aoDescartar }: { sujo: boolean; aoDescartar: () => void }) {
  // A tela real passa o `descartar` memoizado (useCallback/const); inline faria
  // o efeito do hook re-registrar a cada render, que nao e o caso de uso.
  const descartar = useCallback(aoDescartar, [aoDescartar]);
  useBloqueioDeSaida(sujo, descartar);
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

  it('sair sem salvar descarta o formulario e conclui a navegacao', () => {
    const descartar = montar(true);
    console.log('MOCK', typeof descartar, descartar._isMockFunction);
    fireEvent.click(screen.getByRole('button', { name: /ir para outra/i }));
    fireEvent.click(screen.getByRole('button', { name: /sair sem salvar/i }));
    console.log('MOCK RESULT', descartar.mock.calls.length);
    // O AlertDialogAction fecha o proprio alerta ao clicar e o provider so
    // descarta se ele ainda estiver aberto — o aviso continua na tela ate o
    // usuario decidir, entao aqui a confirmacao vem pelo onDescartar.
    expect(descartar).toHaveBeenCalledTimes(1);
    expect(screen.getByText('estou em /outra')).toBeTruthy();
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
