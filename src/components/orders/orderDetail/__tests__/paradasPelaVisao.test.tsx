import { describe, it, expect, vi, beforeEach } from 'vitest';
import { act, render, renderHook, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createElement, type ReactNode } from 'react';
import type { Order } from '@/types';

type Resposta = { data: unknown; error: unknown };
const respostas: Record<string, Resposta> = {};
const lidas: Array<{ tabela: string; colunas: string }> = [];

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: (tabela: string) => ({
      select: (colunas: string) => {
        lidas.push({ tabela, colunas });
        const resposta = () => Promise.resolve(respostas[tabela] ?? { data: [], error: null });
        const consulta: Record<string, unknown> = {
          then: (ok: (r: Resposta) => unknown, falha: (e: unknown) => unknown) => resposta().then(ok, falha),
          maybeSingle: () => Promise.resolve({ data: null, error: null }),
          single: () => Promise.resolve({ data: null, error: null }),
        };
        for (const metodo of ['eq', 'order', 'limit', 'in']) consulta[metodo] = () => consulta;
        return consulta;
      },
    }),
    functions: { invoke: vi.fn() },
  },
}));
vi.mock('@/hooks/useLalamoveUapi', () => ({
  useFleetMutation: () => ({ mutate: vi.fn(), isPending: false }),
  UapiError: class extends Error {},
}));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ isManagerOrAbove: () => true }) }));

import { useOrderDetailData } from '../useOrderDetailData';
import { useOrderActionsController } from '../useOrderActionsController';
import { DeliveryCodesSection } from '../DeliveryCodesSection';
import { DeliveryProofsSection } from '../DeliveryProofsSection';

const pedido = { id: 'ord-1', status: 'ASSIGNING_DRIVER' } as unknown as Order;
const parada = {
  id: 'p-1', order_id: 'ord-1', stop_index: 0, stop_id: 'LS-1', address: 'Rua das Flores, 100',
  contact_name: 'Ana', contact_phone: '***RESTRITO***', remarks: null,
};

/** Os dois hooks no mesmo cache, como na janela do pedido. */
function abrirJanela() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 30_000 } } });
  const wrapper = ({ children }: { children: ReactNode }) => createElement(QueryClientProvider, { client }, children);
  return renderHook(
    () => ({ detalhe: useOrderDetailData(pedido, true), acoes: useOrderActionsController(pedido, () => {}) }),
    { wrapper },
  );
}

describe('paradas do pedido pela visao', () => {
  beforeEach(() => {
    lidas.length = 0;
    for (const t of Object.keys(respostas)) delete respostas[t];
    respostas.lalamove_stops = { data: null, error: { code: '42501', message: 'permission denied' } };
    respostas.lalamove_stops_operator_view = { data: [parada], error: null };
    respostas.lalamove_stop_proofs = { data: [{ id: 'c-1', stop_id: 'p-1', delivery_code: '4821' }], error: null };
  });

  it('abre a janela e a edicao sem uma estragar os dados da outra', async () => {
    const { result } = abrirJanela();
    await waitFor(() => expect(result.current.detalhe.stopsData).toHaveLength(1));
    expect(result.current.detalhe.proofsData?.[0].delivery_code).toBe('4821');
    expect(result.current.acoes.editedStops).toEqual([]);

    act(() => result.current.acoes.openEdit());
    await waitFor(() => expect(result.current.acoes.editedStops).toHaveLength(1));
    expect(result.current.acoes.editedStops[0]).toMatchObject({ stopIndex: 0, contactName: 'Ana' });
    expect(result.current.detalhe.stopsData?.[0]).toMatchObject({ id: 'p-1', stop_index: 0 });
    expect(lidas.map((l) => l.tabela)).not.toContain('lalamove_stops');
  });

  it('telefone escondido, no campo ou na observacao, nunca segue para a Lalamove', async () => {
    respostas.lalamove_stops_operator_view = { data: [{ ...parada, remarks: 'ligar ***RESTRITO***' }], error: null };
    const { result } = abrirJanela();
    act(() => result.current.acoes.openEdit());
    await waitFor(() => expect(result.current.acoes.editedStops).toHaveLength(1));
    act(() => result.current.acoes.updateStop(0, 'address', 'Rua das Flores, 200'));
    expect(result.current.acoes.editCheck.error).toContain('o telefone está oculto');
    act(() => result.current.acoes.updateStop(0, 'contactPhone', '41999990000'));
    expect(result.current.acoes.editCheck.error).toContain('na observação está oculto');
    act(() => result.current.acoes.updateStop(0, 'remarks', 'ligar 41999990000'));
    expect(result.current.acoes.editCheck).toMatchObject({ valid: true });
  });

  it('falha ao buscar os comprovantes aparece como erro, nao como pedido sem codigo', async () => {
    respostas.lalamove_stop_proofs = { data: null, error: { message: 'fora do ar' } };
    const { result } = abrirJanela();
    await waitFor(() => expect(result.current.detalhe.stopsError).toBe(true));
  });

  it('codigo de entrega e foto aparecem ligando o comprovante a parada', () => {
    const paradas = [{ id: 'p-1', order_id: 'ord-1', stop_index: 1, address: 'Rua B' }];
    const comprovantes = [{ id: 'c-1', stop_id: 'p-1', delivery_code: '4821', pod_image_url: 'https://exemplo.test/pod.jpg' }];
    const { container } = render(
      <>
        <DeliveryCodesSection stopsData={paradas} proofsData={comprovantes} stopsError={false} stopsFetching={false} refetchStops={() => {}} />
        <DeliveryProofsSection stopsData={paradas} proofsData={comprovantes} />
      </>,
    );
    expect(screen.getByText('4821')).toBeTruthy();
    expect(container.innerHTML).toContain('https://exemplo.test/pod.jpg');
  });
});
