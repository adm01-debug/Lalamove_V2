import { describe, expect, it } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useSearchParamsState } from '../useSearchParamsState';

const STATUS = ['pendente', 'entregue', 'cancelado'] as const;
type Status = (typeof STATUS)[number];

function renderComUrl(url: string) {
  let localizacao = '';
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[url]}>
      {children}
      <EspiaoDeRota onMudar={(busca) => { localizacao = busca; }} />
    </MemoryRouter>
  );
  const { result } = renderHook(() => useSearchParamsState<Status>('status', 'pendente', STATUS), { wrapper });
  return { result, buscaAtual: () => localizacao };
}

function EspiaoDeRota({ onMudar }: { onMudar: (busca: string) => void }) {
  const { search } = useLocation();
  onMudar(search);
  return null;
}

describe('useSearchParamsState (item 659)', () => {
  it('le o valor da URL quando ele e valido', () => {
    const { result } = renderComUrl('/orders?status=entregue');
    expect(result.current[0]).toBe('entregue');
  });

  it('cai no padrao quando a URL nao traz o parametro', () => {
    const { result } = renderComUrl('/orders');
    expect(result.current[0]).toBe('pendente');
  });

  it('cai no padrao quando o valor da URL nao esta na lista de validos', () => {
    const { result } = renderComUrl('/orders?status=inventado');
    expect(result.current[0]).toBe('pendente');
  });

  it('grava o valor escolhido na URL', () => {
    const { result, buscaAtual } = renderComUrl('/orders');
    act(() => result.current[1]('cancelado'));

    expect(result.current[0]).toBe('cancelado');
    expect(buscaAtual()).toContain('status=cancelado');
  });

  it('remove o parametro da URL quando volta ao padrao e preserva os demais filtros', () => {
    const { result, buscaAtual } = renderComUrl('/orders?q=abc&status=entregue');
    act(() => result.current[1]('pendente'));

    expect(result.current[0]).toBe('pendente');
    expect(buscaAtual()).not.toContain('status=');
    expect(buscaAtual()).toContain('q=abc');
  });

  it('respeita outro filtro ja presente ao trocar o valor', () => {
    const { result, buscaAtual } = renderComUrl('/orders?q=abc');
    act(() => result.current[1]('entregue'));

    expect(buscaAtual()).toContain('q=abc');
    expect(buscaAtual()).toContain('status=entregue');
  });
});

describe('useSearchParamsState — opcoes (etapa 153)', () => {
  const OPCOES = { replace: true, resetar: ['page'] } as const;

  function renderComOpcoes(url: string) {
    let localizacao = '';
    const wrapper = ({ children }: { children: ReactNode }) => (
      <MemoryRouter initialEntries={[url]}>
        {children}
        <EspiaoDeRota onMudar={(busca) => { localizacao = busca; }} />
      </MemoryRouter>
    );
    const { result } = renderHook(
      () => useSearchParamsState<Status>('status', 'pendente', STATUS, OPCOES),
      { wrapper },
    );
    return { result, buscaAtual: () => localizacao };
  }

  it('trocar o filtro zera a pagina e mantem os demais params', () => {
    const { result, buscaAtual } = renderComOpcoes('/orders?status=entregue&page=4&q=abc');
    act(() => result.current[1]('cancelado'));

    expect(buscaAtual()).toContain('status=cancelado');
    expect(buscaAtual()).toContain('q=abc');
    expect(buscaAtual()).not.toContain('page=');
  });

  it('escolher o valor que ja esta na URL nao mexe no historico', () => {
    const { result, buscaAtual } = renderComOpcoes('/orders?status=entregue&page=4');
    act(() => result.current[1]('entregue'));

    expect(buscaAtual()).toContain('page=4');
  });
});
