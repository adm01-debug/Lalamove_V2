import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const { mockFrom } = vi.hoisted(() => ({ mockFrom: vi.fn() }));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: mockFrom },
}));

import { GeoBlockingPage } from '../GeoBlockingPage';

describe('GeoBlockingPage — falha de carga (etapa 192)', () => {
  it('mostra erro e nao informa 0 permitidos / 25 bloqueados quando a consulta falha', async () => {
    mockFrom.mockImplementation(() => ({
      select: () => ({
        order: () => Promise.resolve({ data: null, error: { message: 'offline' } }),
      }),
    }));

    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <GeoBlockingPage />
      </QueryClientProvider>,
    );

    expect(await screen.findByText(/poss.vel carregar a whitelist de pa.ses/)).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
    expect(screen.queryByText('25')).toBeNull();
    expect(screen.getAllByText('—').length).toBe(2);
  });
});
