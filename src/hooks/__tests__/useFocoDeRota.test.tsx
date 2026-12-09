import { describe, expect, it, vi } from 'vitest';
import { act, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { useAcessibilidadeDeRota } from '@/hooks/useFocoDeRota';
import { useLocation } from 'react-router-dom';

function Tela({ titulo, anunciar }: { titulo: string; anunciar: (m: string) => void }) {
  const navigate = useNavigate();
  // MemoryRouter reporta POP ate a primeira navegacao: o teste roda os dois passando PUSH.
  const { pathname } = useLocation();
  const nome = pathname === '/motoristas' ? 'Motoristas' : titulo;
  useAcessibilidadeDeRota(pathname, nome, anunciar);
  return (
    <div>
      <h1 data-titulo-da-rota tabIndex={-1}>{nome}</h1>
      <button type="button" onClick={() => navigate('/motoristas')}>ir-motoristas</button>
      <button type="button" onClick={() => navigate(-1)}>voltar</button>
    </div>
  );
}

function montar(titulo: string, anunciar: (m: string) => void) {
  return render(
    <MemoryRouter initialEntries={['/pedidos']}>
      <Tela titulo={titulo} anunciar={anunciar} />
    </MemoryRouter>,
  );
}

describe('ux-099 / ux-100 — acessibilidade da troca de rota', () => {
  it('ao montar a tela, o titulo recebe o foco para o leitor de tela retomar dali', () => {
    montar('Pedidos', vi.fn());
    expect(document.activeElement).toBe(screen.getByRole('heading', { level: 1 }));
  });

  it('anuncia "<Tela> carregada" depois do debounce', () => {
    vi.useFakeTimers();
    try {
      const anunciar = vi.fn();
      montar('Pedidos', anunciar);
      act(() => vi.advanceTimersByTime(400));
      expect(anunciar).toHaveBeenCalledWith('Pedidos carregada');
    } finally {
      vi.useRealTimers();
    }
  });

  it('navegacoes em sequencia anunciam uma vez so, a ultima tela', () => {
    vi.useFakeTimers();
    try {
      const anunciar = vi.fn();
      montar('Pedidos', anunciar);
      act(() => vi.advanceTimersByTime(400));
      anunciar.mockClear();
      act(() => screen.getByText('ir-motoristas').click());
      act(() => vi.advanceTimersByTime(400));
      expect(anunciar.mock.calls).toEqual([['Motoristas carregada']]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('titulo vazio nao anuncia', () => {
    vi.useFakeTimers();
    try {
      const anunciar = vi.fn();
      montar('   ', anunciar);
      act(() => vi.advanceTimersByTime(400));
      expect(anunciar).not.toHaveBeenCalled();
    } finally {
      vi.useRealTimers();
    }
  });
});
