import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { NavegacaoTelemetria } from '@/components/admin/telemetry/NavegacaoTelemetria';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return createElement(QueryClientProvider, { client }, children);
}

const linha = (over: Record<string, unknown> = {}) => ({
  to_path: '/orders',
  visitas: 10,
  voltar_app: 3,
  voltar_navegador: 5,
  becos_sem_saida: 0,
  cliques_de_frustracao: 0,
  ms_mediana_troca: 420.4,
  ...over,
});

// A aba agora tambem carrega o card de tempo por tarefa (etapa 170).
const RPC_SEM_LINHAS = new Set([
  'navegacao_tarefas_resumo',
  'navegacao_wizard_funil',
  'navegacao_profundidade_largura',
  'navegacao_rotas_sem_visita',
  'navegacao_heatmap_cliques',
  'navegacao_experimentos',
]);
const resposta = (linhas: unknown[] | null, error: unknown = null) => (nome: string) =>
  Promise.resolve(
    error
      ? { data: null, error }
      : { data: RPC_SEM_LINHAS.has(nome) ? [] : linhas, error: null },
  );

describe('NavegacaoTelemetria (etapa 174)', () => {
  beforeEach(() => rpc.mockReset());

  it('chama a RPC da navegacao com a janela de 24 h', async () => {
    rpc.mockImplementation(resposta([linha()]));
    const { findByText } = render(createElement(NavegacaoTelemetria), { wrapper });
    await findByText('/orders');
    expect(rpc).toHaveBeenCalledWith('navegacao_visao_geral', { _horas: 24 });
  });

  it('soma os totais e mostra a mediana formatada', async () => {
    rpc.mockImplementation(
      resposta([linha(), linha({ to_path: '/drivers', visitas: 5, voltar_app: 1, voltar_navegador: 2, ms_mediana_troca: 1500 })]),
    );
    const { findByText, getByText } = render(createElement(NavegacaoTelemetria), { wrapper });
    await findByText('/drivers');
    expect(getByText('15')).toBeTruthy(); // visitas somadas
    expect(getByText('420 ms')).toBeTruthy();
    expect(getByText('1.5 s')).toBeTruthy();
  });

  it('mostra o vazio quando nao ha evento no periodo', async () => {
    rpc.mockImplementation(resposta([]));
    const { findByText } = render(createElement(NavegacaoTelemetria), { wrapper });
    await findByText(/Nenhuma navegação registrada/);
  });

  it('mostra erro com opcao de tentar de novo', async () => {
    rpc.mockImplementation(resposta(null, { message: 'funcao ausente' }));
    const { findByText } = render(createElement(NavegacaoTelemetria), { wrapper });
    await findByText(/Não foi possível carregar a navegação/);
  });
});
