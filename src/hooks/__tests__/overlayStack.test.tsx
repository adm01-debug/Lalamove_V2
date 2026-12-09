import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { OverlayStackProvider } from '@/hooks/navegacaoProviders';
import { useOverlayRegistrado, useOverlayStack } from '@/hooks/navegacao';

function Sonda() {
  const { fecharTopo } = useOverlayStack();
  const [resultado, setResultado] = useState('');
  return (
    <div>
      <span data-testid="resultado">{resultado}</span>
      <button type="button" onClick={() => setResultado(String(fecharTopo()))}>voltar</button>
    </div>
  );
}

function Gerenciador({ fechar1, fechar2 }: { fechar1: () => void; fechar2: () => void }) {
  const { registrar, fecharTopo } = useOverlayStack();
  const [resultado, setResultado] = useState('');
  return (
    <div>
      <span data-testid="resultado">{resultado}</span>
      <button type="button" onClick={() => { registrar(fechar1); }}>abrir-1</button>
      <button type="button" onClick={() => { registrar(fechar2); }}>abrir-2</button>
      <button type="button" onClick={() => setResultado(String(fecharTopo()))}>fechar-topo</button>
    </div>
  );
}

function Overlay() {
  const [aberto, setAberto] = useState(false);
  useOverlayRegistrado(aberto, () => setAberto(false));
  return (
    <button type="button" onClick={() => setAberto((v) => !v)}>
      {aberto ? 'modal-aberto' : 'modal-fechado'}
    </button>
  );
}

function SondaRegistro({ fechar, aoFechar }: { fechar: () => void; aoFechar: (fechou: boolean) => void }) {
  const { fecharTopo } = useOverlayStack();
  useOverlayRegistrado(true, fechar);
  return <button type="button" onClick={() => aoFechar(fecharTopo())}>fechar-topo</button>;
}

describe('useOverlayStack (UX-028)', () => {
  it('fecha o overlay do topo sem navegar', () => {
    const fechar1 = vi.fn();
    const fechar2 = vi.fn();
    render(
      <OverlayStackProvider>
        <Gerenciador fechar1={fechar1} fechar2={fechar2} />
      </OverlayStackProvider>,
    );

    act(() => screen.getByText('abrir-1').click());
    act(() => screen.getByText('abrir-2').click());

    act(() => screen.getByText('fechar-topo').click());
    expect(screen.getByTestId('resultado').textContent).toBe('true');
    expect(fechar2).toHaveBeenCalledTimes(1);
    expect(fechar1).not.toHaveBeenCalled();
  });

  it('sem overlay aberto devolve false em vez de navegar para lugar nenhum', () => {
    render(<OverlayStackProvider><Sonda /></OverlayStackProvider>);
    act(() => screen.getByText('voltar').click());
    expect(screen.getByTestId('resultado').textContent).toBe('false');
  });

  it('useOverlayRegistrado registra so enquanto aberto', () => {
    render(
      <OverlayStackProvider>
        <Sonda />
        <Overlay />
      </OverlayStackProvider>,
    );
    act(() => screen.getByText('voltar').click());
    expect(screen.getByTestId('resultado').textContent).toBe('false');
    act(() => screen.getByText('modal-fechado').click());
    act(() => screen.getByText('voltar').click());
    expect(screen.getByTestId('resultado').textContent).toBe('true');
    expect(screen.getByText('modal-fechado')).toBeTruthy();
  });

  it('fecharTopo usa o callback mais recente, nao o do primeiro render', () => {
    const antigo = vi.fn();
    const novo = vi.fn();
    const resultados: boolean[] = [];
    const { rerender } = render(
      <OverlayStackProvider>
        <SondaRegistro fechar={antigo} aoFechar={(f) => resultados.push(f)} />
      </OverlayStackProvider>,
    );
    rerender(
      <OverlayStackProvider>
        <SondaRegistro fechar={novo} aoFechar={(f) => resultados.push(f)} />
      </OverlayStackProvider>,
    );
    act(() => screen.getByText('fechar-topo').click());
    expect(resultados).toEqual([true]);
    expect(novo).toHaveBeenCalledTimes(1);
    expect(antigo).not.toHaveBeenCalled();
  });

  it('fora do provider devolve estado vazio em vez de quebrar', () => {
    expect(() => render(<Sonda />)).not.toThrow();
    expect(screen.getByTestId('resultado').textContent).toBe('');
  });
});
