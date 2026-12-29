import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { AlcanceDaNavegacao } from '@/components/admin/telemetry/AlcanceDaNavegacao';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return createElement(QueryClientProvider, { client }, children);
}

const papel = (over: Record<string, unknown> = {}) => ({
  papel: 'operator',
  sessoes: 12,
  rotas_distintas: 8,
  profundidade_media: 6.5,
  profundidade_p50: 5,
  profundidade_p90: 11,
  ...over,
});

function resposta(dadosPorRpc: Record<string, unknown[]>) {
  return (nome: string) => Promise.resolve({ data: dadosPorRpc[nome] ?? [], error: null });
}

describe('AlcanceDaNavegacao (etapa 173, KPI 6)', () => {
  beforeEach(() => rpc.mockReset());

  it('consulta profundidade e rotas sem visita convertendo horas em dias', async () => {
    rpc.mockImplementation(resposta({ navegacao_profundidade_largura: [papel()] }));
    const { findByText } = render(createElement(AlcanceDaNavegacao, { horas: 720 }), { wrapper });
    await findByText('Operador');
    expect(rpc).toHaveBeenCalledWith('navegacao_profundidade_largura', { _dias: 30 });
    const chamadaRotas = rpc.mock.calls.find(([nome]) => nome === 'navegacao_rotas_sem_visita');
    expect(chamadaRotas?.[1]).toMatchObject({ _dias: 30 });
    expect(Array.isArray((chamadaRotas?.[1] as { _rotas: string[] })._rotas)).toBe(true);
    expect((chamadaRotas?.[1] as { _rotas: string[] })._rotas).toContain('/orders');
  });

  it('mostra papeis, sessoes, profundidade e as rotas sem visita', async () => {
    rpc.mockImplementation(
      resposta({
        navegacao_profundidade_largura: [
          papel({ papel: 'operator', sessoes: 12, rotas_distintas: 8 }),
          papel({ papel: 'admin', sessoes: 3, rotas_distintas: 21, profundidade_media: 14, profundidade_p50: 9, profundidade_p90: 17 }),
        ],
        navegacao_rotas_sem_visita: [{ rota: '/orders' }],
      }),
    );
    const { findByText, getByText } = render(createElement(AlcanceDaNavegacao, { horas: 168 }), { wrapper });
    await findByText('Admin');
    expect(getByText('Operador')).toBeTruthy();
    expect(getByText('6.5')).toBeTruthy();
    expect(getByText('11.0')).toBeTruthy();
    expect(getByText('14.0')).toBeTruthy();
    expect(getByText('17.0')).toBeTruthy();
    expect(await findByText(/1 de \d+ rotas sem visita em 7 dias/)).toBeTruthy();
    expect(getByText('/orders')).toBeTruthy();
  });

  it('diz quando todas as rotas foram visitadas', async () => {
    rpc.mockImplementation(resposta({ navegacao_profundidade_largura: [papel()] }));
    const { findByText } = render(createElement(AlcanceDaNavegacao, { horas: 24 }), { wrapper });
    await findByText(/Todas as rotas do app foram visitadas/);
  });
});
