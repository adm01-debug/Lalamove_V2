import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation, useNavigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useSearchParamsState } from '../useSearchParamsState';

const ABAS = ['visao', 'detalhe'] as const;
type Aba = (typeof ABAS)[number];

/**
 * Item 677 (UX-187), cenario "aba interna": o contrato de URL da etapa 153 diz
 * que mudanca de aba empilha historico (push) — e por isso o Voltar do
 * navegador troca de aba. Troca de filtro nao empilha (replace).
 */
function montar(url: string) {
  const rota = { busca: '' };
  function Sonda() {
    const [aba, setAba] = useSearchParamsState<Aba>('aba', 'visao', ABAS);
    const [status, setStatus] = useSearchParamsState<string>('status', 'ALL');
    const { search } = useLocation();
    const navigate = useNavigate();
    rota.busca = search;
    return (
      <div>
        <span data-testid="aba">{aba}</span>
        <span data-testid="status">{status}</span>
        <button type="button" onClick={() => setAba('detalhe')}>aba detalhe</button>
        <button type="button" onClick={() => setStatus('PENDING')}>filtro pending</button>
        <button type="button" onClick={() => navigate(-1)}>voltar</button>
      </div>
    );
  }
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={['/reports', url]} initialIndex={1}>
      {children}
      <Sonda />
    </MemoryRouter>
  );
  return { ...renderHook(() => null, { wrapper: Wrapper }), rota };
}

describe('useSearchParamsState — Voltar do navegador (item 677)', () => {
  it('trocar de aba empilha historico: o Voltar desfaz a troca', () => {
    const { rota } = montar('/reports');
    act(() => {
      document.querySelector<HTMLButtonElement>('button:nth-of-type(1)')?.click();
    });
    expect(rota.busca).toBe('?aba=detalhe');

    act(() => {
      document.querySelector<HTMLButtonElement>('button:nth-of-type(3)')?.click();
    });
    expect(rota.busca).toBe('');
  });

  it('reabrir o mesmo valor depois do Voltar passa pela guarda de duplicidade', () => {
    const { rota } = montar('/reports');
    act(() => {
      document.querySelector<HTMLButtonElement>('button:nth-of-type(1)')?.click();
    });
    expect(rota.busca).toBe('?aba=detalhe');

    act(() => {
      document.querySelector<HTMLButtonElement>('button:nth-of-type(3)')?.click();
    });
    expect(rota.busca).toBe('');

    // Mesmo pedido (mesmo base e mesmo valor) depois de o Voltar desfazer o
    // passo: e um clique novo, nao a chamada dupla do Radix.
    act(() => {
      document.querySelector<HTMLButtonElement>('button:nth-of-type(1)')?.click();
    });
    expect(rota.busca).toBe('?aba=detalhe');
  });

  it('trocar de filtro nao empilha historico', () => {
    const { rota } = montar('/reports');
    act(() => {
      document.querySelector<HTMLButtonElement>('button:nth-of-type(2)')?.click();
    });
    expect(rota.busca).toBe('?status=PENDING');

    act(() => {
      document.querySelector<HTMLButtonElement>('button:nth-of-type(3)')?.click();
    });
    // O Voltar saiu da tela (voltou para a entrada anterior), nao "desfez" o filtro.
    expect(rota.busca).toBe('');
  });
});
