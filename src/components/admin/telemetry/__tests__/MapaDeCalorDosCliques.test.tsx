import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { MapaDeCalorDosCliques } from '@/components/admin/telemetry/MapaDeCalorDosCliques';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return createElement(QueryClientProvider, { client }, children);
}

const celula = (over: Record<string, unknown> = {}) => ({
  rota: '/orders',
  viewport: 'mobile',
  celula: '3,17',
  cliques: 7,
  ...over,
});

describe('MapaDeCalorDosCliques (etapa 176, UX-176)', () => {
  beforeEach(() => rpc.mockReset());

  it('consulta o heatmap com a janela em dias', async () => {
    rpc.mockResolvedValue({ data: [celula()], error: null });
    const { findByText } = render(createElement(MapaDeCalorDosCliques, { horas: 720 }), { wrapper });
    await findByText(/cliques em \/orders/);
    expect(rpc).toHaveBeenCalledWith('navegacao_heatmap_cliques', { _dias: 30 });
  });

  it('desenha a grade 20x20 com a intensidade do clique amostrado', async () => {
    rpc.mockResolvedValue({
      data: [celula({ cliques: 7 }), celula({ celula: '4,18', cliques: 3 })],
      error: null,
    });
    const { findByText, container } = render(createElement(MapaDeCalorDosCliques, { horas: 168 }), { wrapper });
    await findByText(/10 cliques em \/orders/);
    const celulas = container.querySelectorAll('[data-celula]');
    expect(celulas).toHaveLength(400);
    expect(container.querySelector('[data-celula="3,17"]')?.getAttribute('data-cliques')).toBe('7');
    expect(container.querySelector('[data-celula="4,18"]')?.getAttribute('data-cliques')).toBe('3');
    expect(container.querySelector('[data-celula="0,0"]')?.getAttribute('data-cliques')).toBe('0');
  });

  it('mostra o vazio quando nao ha clique amostrado', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { findByText } = render(createElement(MapaDeCalorDosCliques, { horas: 24 }), { wrapper });
    await findByText(/Sem cliques amostrados/);
  });
});
