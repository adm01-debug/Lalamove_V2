import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { ExperimentosDeNavegacao } from '@/components/admin/telemetry/ExperimentosDeNavegacao';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return createElement(QueryClientProvider, { client }, children);
}

const linha = (over: Record<string, unknown> = {}) => ({
  experimento: 'fab-mobile',
  variante: 'com',
  usuarios: 20,
  sessoes: 40,
  cliques_no_voltar: 4,
  cliques_no_fab: 10,
  tarefas_concluidas: 6,
  voltar_do_navegador: 2,
  rage_clicks: 0,
  cliques_canto_inferior: 3,
  usuarios_com_fab: 10,
  ...over,
});

describe('ExperimentosDeNavegacao (etapas 178/179/180)', () => {
  beforeEach(() => rpc.mockReset());

  it('consulta a RPC na janela em dias e mostra os dois bracos', async () => {
    rpc.mockResolvedValue({
      data: [
        linha({ variante: 'com' }),
        linha({ variante: 'sem', usuarios_com_fab: 0, cliques_no_fab: 0, cliques_no_voltar: 1, rage_clicks: 4 }),
      ],
      error: null,
    });
    const { findByText, getAllByText, container } = render(
      createElement(ExperimentosDeNavegacao, { horas: 720 }),
      { wrapper },
    );
    await findByText('A · com FAB');
    expect(rpc).toHaveBeenCalledWith('navegacao_experimentos', { _dias: 30 });
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(getAllByText('(50.0% dos usuários)').length).toBe(1);
    expect(getAllByText('(0.10/sessão)').length).toBe(1);
    expect(getAllByText('(0.03/sessão)').length).toBe(1);
  });

  it('mostra o vazio quando nao ha evento no periodo', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { findByText } = render(createElement(ExperimentosDeNavegacao, { horas: 168 }), {
      wrapper,
    });
    await findByText('Sem dados dos experimentos no período.');
    expect(rpc).toHaveBeenCalledWith('navegacao_experimentos', { _dias: 7 });
  });

  it('mostra erro com opcao de tentar de novo', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'funcao ausente' } });
    const { findByText } = render(createElement(ExperimentosDeNavegacao, { horas: 168 }), {
      wrapper,
    });
    await findByText('Não foi possível carregar os experimentos de navegação.');
  });
});
