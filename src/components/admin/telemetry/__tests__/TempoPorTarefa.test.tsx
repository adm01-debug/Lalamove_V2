import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { TempoPorTarefa } from '@/components/admin/telemetry/TempoPorTarefa';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return createElement(QueryClientProvider, { client }, children);
}

const semana = (over: Record<string, unknown> = {}) => ({
  task_id: 'aprovar_motorista',
  semana: '2027-01-04',
  amostras: 7,
  p50: 22150.7,
  p90: 48900.2,
  ...over,
});

describe('TempoPorTarefa (etapa 170)', () => {
  beforeEach(() => rpc.mockReset());

  it('consulta a RPC das tarefas com 8 semanas', async () => {
    rpc.mockResolvedValue({ data: [semana()], error: null });
    const { findByText } = render(createElement(TempoPorTarefa), { wrapper });
    await findByText('Aprovar motorista');
    expect(rpc).toHaveBeenCalledWith('navegacao_tarefas_resumo', { _semanas: 8 });
  });

  it('mostra p50 e p90 em segundos e o total de amostras', async () => {
    rpc.mockResolvedValue({ data: [semana(), semana({ task_id: 'criar_pedido', p50: 840, p90: 1960 })], error: null });
    const { findByText, getAllByText, getByText } = render(createElement(TempoPorTarefa), { wrapper });
    await findByText('Criar pedido');
    expect(getByText('22.2 s')).toBeTruthy();
    expect(getByText('48.9 s')).toBeTruthy();
    expect(getByText('840 ms')).toBeTruthy();
    expect(getByText('2.0 s')).toBeTruthy();
    expect(getAllByText('7')).toHaveLength(2);
  });

  it('cai no rotulo cru quando a tarefa nao esta mapeada', async () => {
    rpc.mockResolvedValue({ data: [semana({ task_id: 'tarefa_nova' })], error: null });
    const { findByText } = render(createElement(TempoPorTarefa), { wrapper });
    await findByText('tarefa_nova');
  });

  it('mostra o vazio quando nao ha tarefa concluida', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { findByText } = render(createElement(TempoPorTarefa), { wrapper });
    await findByText(/Nenhuma tarefa concluída/);
  });

  it('mostra erro quando a RPC falha', async () => {
    rpc.mockResolvedValue({ data: null, error: { message: 'sem permissao' } });
    const { findByText } = render(createElement(TempoPorTarefa), { wrapper });
    await findByText(/Não foi possível carregar o tempo por tarefa/);
  });
});
