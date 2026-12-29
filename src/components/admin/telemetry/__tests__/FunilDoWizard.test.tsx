import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

const rpc = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { rpc: (...args: unknown[]) => rpc(...args) },
}));

import { FunilDoWizard } from '@/components/admin/telemetry/FunilDoWizard';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return createElement(QueryClientProvider, { client }, children);
}

const passo = (over: Record<string, unknown> = {}) => ({
  passo: 'form',
  iniciaram: 10,
  concluiram: 4,
  abandonaram: 2,
  ...over,
});

describe('FunilDoWizard (etapa 171, KPI 4)', () => {
  beforeEach(() => rpc.mockReset());

  it('consulta o funil com a janela recebida', async () => {
    rpc.mockResolvedValue({ data: [passo()], error: null });
    const { findByText } = render(createElement(FunilDoWizard, { horas: 168 }), { wrapper });
    await findByText('Dados');
    expect(rpc).toHaveBeenCalledWith('navegacao_wizard_funil', { _horas: 168 });
  });

  it('mostra passo, quantos passaram, concluiram e fecharam ali', async () => {
    rpc.mockResolvedValue({
      data: [
        passo({ passo: 'form', iniciaram: 10, concluiram: 4, abandonaram: 6 }),
        passo({ passo: 'quoting', iniciaram: 4, concluiram: 3, abandonaram: 1 }),
        passo({ passo: 'done', iniciaram: 3, concluiram: 3, abandonaram: 0 }),
      ],
      error: null,
    });
    const { findByText, getByText } = render(createElement(FunilDoWizard, { horas: 24 }), { wrapper });
    await findByText('Cotação');
    expect(getByText('Concluído')).toBeTruthy();
    expect(getByText('60%')).toBeTruthy(); // 6 de 10 fecharam no passo Dados
    expect(getByText('25%')).toBeTruthy(); // 1 de 4 fecharam na Cotação
    expect(getByText('0%')).toBeTruthy(); // ninguem fechou em Concluído
  });

  it('mostra o vazio quando nao ha passo registrado no periodo', async () => {
    rpc.mockResolvedValue({ data: [], error: null });
    const { findByText } = render(createElement(FunilDoWizard, { horas: 24 }), { wrapper });
    await findByText(/Nenhum passo do novo pedido/);
  });
});
