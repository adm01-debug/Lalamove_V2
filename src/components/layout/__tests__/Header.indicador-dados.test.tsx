import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

vi.mock('@/hooks/useActiveAlerts', () => ({
  useActiveAlerts: () => ({ data: [], isLoading: false }),
  useAlertActions: () => ({ dismissMutation: { mutate: vi.fn() }, markAsReadMutation: { mutate: vi.fn() } }),
}));
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({ user: { id: 'u1', email: 'dev@promo.com', user_metadata: { full_name: 'Dev Promo' } }, signOut: vi.fn() }),
}));
vi.mock('@/hooks/useTheme', () => ({ useTheme: () => ({ mode: 'light', setMode: vi.fn(), isDark: false }) }));
vi.mock('@/components/ui/smart-breadcrumbs', () => ({ SmartBreadcrumbs: () => null, MobileBreadcrumbs: () => null }));
vi.mock('@/components/ui/language-selector', () => ({ LanguageSelector: () => null }));
vi.mock('@/components/ui/back-button', () => ({ BackButton: () => null }));

import { Header } from '@/components/layout/Header';

const renderComQuery = (client: QueryClient) =>
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/dashboard']}>
        <Header title="Dashboard" />
      </MemoryRouter>
    </QueryClientProvider>,
  );

describe('Header — indicador de dados separado do de navegacao (UX-072)', () => {
  it('sem busca em andamento nao mostra o indicador', () => {
    renderComQuery(new QueryClient());
    expect(screen.queryByTestId('indicador-dados-atualizando')).toBeNull();
  });

  it('aparece enquanto uma consulta atualiza em segundo plano', async () => {
    const client = new QueryClient();
    const promessa = client.fetchQuery({
      queryKey: ['lenta'],
      queryFn: () => new Promise((resolve) => setTimeout(() => resolve('ok'), 20)),
    });
    renderComQuery(client);
    expect(await screen.findByTestId('indicador-dados-atualizando')).toBeTruthy();
    expect(screen.getByRole('status').getAttribute('aria-live')).toBe('polite');
    await promessa;
  });

  it('fora do QueryClient o cabecalho continua renderizando sem o indicador', () => {
    render(
      <MemoryRouter initialEntries={['/dashboard']}>
        <Header title="Dashboard" />
      </MemoryRouter>,
    );
    expect(screen.getByText('Dashboard')).toBeTruthy();
    expect(screen.queryByTestId('indicador-dados-atualizando')).toBeNull();
  });
});
