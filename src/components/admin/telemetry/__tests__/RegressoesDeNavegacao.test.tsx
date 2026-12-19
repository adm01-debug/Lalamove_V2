import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';

const from = vi.fn();
vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: (...args: unknown[]) => from(...args) },
}));

import { RegressoesDeNavegacao } from '@/components/admin/telemetry/RegressoesDeNavegacao';

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  return createElement(QueryClientProvider, { client }, children);
}

function consulta(linhas: unknown[]) {
  const passos: string[] = [];
  const builder: Record<string, unknown> = {};
  for (const metodo of ['select', 'eq', 'gte', 'order', 'limit']) {
    builder[metodo] = (...args: unknown[]) => {
      passos.push(`${metodo}:${String(args[0])}=${args.length > 1 ? String(args[1]) : ''}`);
      return builder;
    };
  }
  builder.then = (resolver: (v: unknown) => unknown) =>
    Promise.resolve({ data: linhas, error: null }).then(resolver);
  builder.__passos = passos;
  return builder;
}

describe('RegressoesDeNavegacao (etapa 181)', () => {
  beforeEach(() => from.mockReset());

  it('lista as regressoes relatadas com a tela e o motivo', async () => {
    const b = consulta([
      {
        id: 'a1',
        severity: 'WARNING',
        title: 'Tela sem saída em rota nova: /checkout',
        message: 'detalhe',
        created_at: '2026-12-21T11:00:00Z',
        metadata: { subtype: 'DEAD_END', rota: '/checkout' },
      },
      {
        id: 'a2',
        severity: 'WARNING',
        title: 'Voltar do navegador subiu 40% no período',
        message: 'detalhe',
        created_at: '2026-12-14T11:00:00Z',
        metadata: { subtype: 'BROWSER_BACK', variacao_pct: 40 },
      },
    ]);
    from.mockReturnValue(b);
    const { findByText, getByText } = render(createElement(RegressoesDeNavegacao, { horas: 24 }), {
      wrapper,
    });
    await findByText('/checkout');
    expect(getByText('Todas as telas')).toBeTruthy();
    expect(getByText('Voltar do navegador subiu 40% no período')).toBeTruthy();
    expect(b.__passos).toContain('eq:type=NAVIGATION_REGRESSION');
  });

  it('mostra o vazio quando nenhuma regressao foi relatada', async () => {
    from.mockReturnValue(consulta([]));
    const { findByText } = render(createElement(RegressoesDeNavegacao, { horas: 168 }), { wrapper });
    await findByText(/Nenhuma regressão de navegação relatada/);
  });
});