import { describe, it, expect, vi, beforeEach } from 'vitest';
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
});
