import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * A acao `get` da edge `external-companies` (supabase/functions/external-companies/index.ts:174)
 * e o hook `useExternalRecord` existiam sem nenhum chamador: a tabela mostrava 5
 * colunas e o resto do cadastro (CNPJ, razao social, site, ramo) nao aparecia em
 * lugar nenhum. O botao "Ver detalhe" abre o dialogo que le por esse hook.
 */
const useExternalRecordMock = vi.fn();

vi.mock('@/hooks/useExternalData', async () => {
  const real = await vi.importActual<typeof import('@/hooks/useExternalData')>(
    '@/hooks/useExternalData',
  );
  return {
    ...real,
    useExternalList: () => ({
      data: {
        data: [{ id: 'emp-1', name: 'Promo Brindes', city: 'Sao Paulo', state: 'SP' }],
        count: 1,
        table: 'companies',
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    }),
    useExternalStats: () => ({
      data: undefined,
      isLoading: false,
      isError: false,
      refetch: vi.fn(),
    }),
    useExternalRecord: (table: string, id: string | null) => useExternalRecordMock(table, id),
  };
});

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), functions: { invoke: vi.fn() } },
}));

import ExternalDataPage from '../ExternalDataPage';

function renderPage() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <ExternalDataPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('ExternalDataPage — detalhe do registro externo', () => {
  beforeEach(() => {
    useExternalRecordMock.mockReset();
    useExternalRecordMock.mockReturnValue({
      data: undefined,
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
  });

  it('so consulta a edge depois do clique no botao Ver detalhe', () => {
    renderPage();
    expect(useExternalRecordMock).toHaveBeenCalledWith('companies', null);

    fireEvent.click(screen.getByLabelText('Ver detalhe de Promo Brindes'));
    expect(useExternalRecordMock).toHaveBeenLastCalledWith('companies', 'emp-1');
  });

  it('mostra os campos que a listagem nao tem', () => {
    useExternalRecordMock.mockReturnValue({
      data: {
        data: {
          id: 'emp-1',
          name: 'Promo Brindes',
          cnpj: '00.000.000/0001-00',
          razao_social: 'Promo Brindes LTDA',
          is_customer: true,
          estados_atendidos: ['SP', 'RJ'],
          website: '',
        },
      },
      isLoading: false,
      isError: false,
      error: null,
      refetch: vi.fn(),
    });
    renderPage();
    fireEvent.click(screen.getByLabelText('Ver detalhe de Promo Brindes'));

    expect(screen.getByText('00.000.000/0001-00')).toBeTruthy();
    expect(screen.getByText('Promo Brindes LTDA')).toBeTruthy();
    expect(screen.getByText('Sim')).toBeTruthy();
    expect(screen.getByText('SP, RJ')).toBeTruthy();
    // Campo vazio nao vira linha "Site: —".
    expect(screen.queryByText('Site')).toBeNull();
  });
});
