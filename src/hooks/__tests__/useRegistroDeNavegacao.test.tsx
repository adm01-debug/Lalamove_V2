import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render } from '@testing-library/react';
import { createElement, useEffect } from 'react';
import { MemoryRouter, Route, Routes, useNavigate } from 'react-router-dom';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { telemetriaDeNavegacaoParaTeste } from '@/services/navigationTelemetry';
import {
  esquecerVia,
  instalarDeteccaoDePopstate,
  instalarHeatmapDeCliques,
  marcarVia,
  useRegistroDeNavegacao,
} from '@/hooks/useRegistroDeNavegacao';

let irPara: ((rota: string) => void) | null = null;

function Atalho() {
  const navigate = useNavigate();
  // Atribuicao dentro de efeito: o linter proibe side effect no corpo do render.
  useEffect(() => {
    irPara = navigate;
  }, [navigate]);
  return null;
}

function Tela() {
  useRegistroDeNavegacao();
  return null;
}

function montar(rotaInicial: string) {
  return render(
    createElement(
      MemoryRouter,
      { initialEntries: [rotaInicial] },
      createElement(Atalho),
      createElement(
        Routes,
        null,
        createElement(Route, { path: '*', element: createElement(Tela, null) }),
      ),
    ),
  );
}

function eventos() {
  return telemetriaDeNavegacaoParaTeste.buffer();
}

describe('useRegistroDeNavegacao (etapas 166/167)', () => {
  beforeEach(() => {
    telemetriaDeNavegacaoParaTeste.limpar();
    esquecerVia();
    irPara = null;
    rpc.mockReset().mockResolvedValue({ data: 1, error: null });
  });

  it('registra a primeira tela como deep-link', () => {
    montar('/orders');
    expect(eventos()[0]).toMatchObject({ event: 'route_change', to_path: '/orders', via: 'deep-link' });
  });

  it('registra origem, destino, via e tempo na troca de tela', async () => {
    montar('/orders');
    act(() => marcarVia('menu'));
    act(() => irPara?.('/drivers'));
    const troca = eventos().filter((e) => e.event === 'route_change').at(-1);
    expect(troca).toMatchObject({ from_path: '/orders', to_path: '/drivers', via: 'menu' });
    expect(typeof troca?.duration_ms).toBe('number');
    expect(troca?.duration_ms).toBeGreaterThanOrEqual(0);
  });

  it('consome a marca: a tela seguinte sem marca fica como programatico', () => {
    montar('/orders');
    act(() => marcarVia('menu'));
    act(() => irPara?.('/drivers'));
    act(() => irPara?.('/alerts'));
    const ultima = eventos().filter((e) => e.event === 'route_change').at(-1);
    expect(ultima).toMatchObject({ from_path: '/drivers', to_path: '/alerts', via: 'programatico' });
  });

  it('popstate marca a proxima troca como Voltar do navegador', () => {
    montar('/orders');
    const desinstalar = instalarDeteccaoDePopstate();
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    act(() => irPara?.('/drivers'));
    const troca = eventos().filter((e) => e.event === 'route_change').at(-1);
    expect(troca?.via).toBe('browser-back');
    desinstalar();
  });

  it('etapa 168: o Voltar do navegador tambem vira evento browser_back com origem e destino', () => {
    montar('/orders');
    const desinstalar = instalarDeteccaoDePopstate();
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    act(() => irPara?.('/drivers'));
    const evento = eventos().find((e) => e.event === 'browser_back');
    expect(evento).toMatchObject({ from_path: '/orders', to_path: '/drivers', via: 'browser-back' });
    // A navegacao normal nao inventa browser_back.
    act(() => marcarVia('menu'));
    act(() => irPara?.('/alerts'));
    expect(eventos().filter((e) => e.event === 'browser_back')).toHaveLength(1);
    desinstalar();
  });

  it('etapa 169: tela parada sem clique e abandonada pelo navegador vira dead_end', () => {
    let agora = 1_000;
    const relogio = vi.spyOn(performance, 'now').mockImplementation(() => agora);
    try {
      montar('/orders');
      agora = 5_000;
      const desinstalar = instalarDeteccaoDePopstate();
      act(() => {
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      act(() => irPara?.('/drivers'));
      const beco = eventos().find((e) => e.event === 'dead_end');
      expect(beco).toMatchObject({ to_path: '/orders', from_path: '/orders' });
      expect(beco?.duration_ms).toBeGreaterThanOrEqual(3_000);
      desinstalar();
    } finally {
      relogio.mockRestore();
    }
  });

  it('etapa 169: quem clicou na tela nao conta como beco sem saida', () => {
    let agora = 1_000;
    const relogio = vi.spyOn(performance, 'now').mockImplementation(() => agora);
    try {
      montar('/orders');
      agora = 5_000;
      const botao = document.createElement('button');
      document.body.appendChild(botao);
      act(() => botao.click());
      const desinstalar = instalarDeteccaoDePopstate();
      act(() => {
        window.dispatchEvent(new PopStateEvent('popstate'));
      });
      act(() => irPara?.('/drivers'));
      expect(eventos().some((e) => e.event === 'dead_end')).toBe(false);
      botao.remove();
      desinstalar();
    } finally {
      relogio.mockRestore();
    }
  });

  it('etapa 169: saida rapida (menos de 3 s) nao e beco sem saida', () => {
    montar('/orders');
    const desinstalar = instalarDeteccaoDePopstate();
    act(() => {
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    act(() => irPara?.('/drivers'));
    // O browser_back existe; o que nao existe e o beco (saida rapida).
    expect(eventos().some((e) => e.event === 'browser_back')).toBe(true);
    expect(eventos().some((e) => e.event === 'dead_end')).toBe(false);
    desinstalar();
  });
});

describe('instalarHeatmapDeCliques (etapa 176)', () => {
  afterEach(() => {
    telemetriaDeNavegacaoParaTeste.limpar();
    vi.restoreAllMocks();
    sessionStorage.clear();
  });

  beforeEach(() => {
    telemetriaDeNavegacaoParaTeste.limpar();
    rpc.mockReset().mockResolvedValue({ data: 1, error: null });
    sessionStorage.clear();
  });

  function clicar(x: number, y: number, alvo?: Element) {
    const evento = new MouseEvent('click', { bubbles: true, clientX: x, clientY: y });
    (alvo ?? document.body).dispatchEvent(evento);
  }

  it('grava a celula da grade nas sessoes sorteadas para a amostra', () => {
    const desinstalar = instalarHeatmapDeCliques(document, () => true);
    clicar(380, 380);
    desinstalar();
    const clique = eventos().find((e) => e.event === 'click_grid');
    expect(clique?.click_grid).toBe('7,9');
  });

  it('nao grava nada nas sessoes fora da amostra', () => {
    const desinstalar = instalarHeatmapDeCliques(document, () => false);
    clicar(10, 10);
    desinstalar();
    expect(eventos().some((e) => e.event === 'click_grid')).toBe(false);
  });

  it('ignora clique em area que pede para nao ser rastreada', () => {
    const area = document.createElement('div');
    area.setAttribute('data-tracking', 'off');
    const dentro = document.createElement('span');
    area.appendChild(dentro);
    document.body.appendChild(area);
    const desinstalar = instalarHeatmapDeCliques(document, () => true);
    clicar(100, 100, dentro);
    desinstalar();
    area.remove();
    expect(eventos().some((e) => e.event === 'click_grid')).toBe(false);
  });
});
