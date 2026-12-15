import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * QA-155 (M-073): o aviso "Canais ligados sem destino" tinha um botao "Configurar"
 * apontando para `#configuracoes` — ancora que nao existe em nenhum lugar do app.
 * Clicar nao levava a lugar nenhum. Agora ele aponta para o cartao do primeiro
 * alerta que precisa de destino.
 */
const useAlertConfigurationsMock = vi.fn();
const createMutateMock = vi.fn();

vi.mock('@/hooks/useAlertConfigurations', () => ({
  useAlertConfigurations: () => useAlertConfigurationsMock(),
  useCreateAlertConfiguration: () => ({ mutate: createMutateMock, isPending: false }),
  useUpdateAlertConfiguration: () => ({ mutate: vi.fn(), isPending: false }),
  useDeleteAlertConfiguration: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/hooks/useTestNotification', () => ({
  useTestNotification: () => ({ mutate: vi.fn(), isPending: false }),
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: { from: vi.fn(), channel: vi.fn(), removeChannel: vi.fn() },
}));

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { info: vi.fn(), success: vi.fn(), error: vi.fn() }),
}));

import { AlertConfigurationsPage } from '../AlertConfigurationsPage';

function configComCanalSemDestino(id: string) {
  return {
    id,
    alert_type: 'LATE_DELIVERY',
    channel: 'email',
    name: 'Entrega atrasada',
    is_enabled: true,
    message_template: null,
    notify_whatsapp: true,
    notify_email: false,
    notify_slack: false,
    notify_sms: false,
    notify_bitrix24_task: false,
    whatsapp_numbers: [],
    email_addresses: [],
    slack_channels: [],
    sms_numbers: [],
    escalation_enabled: false,
    escalation_after_minutes: null,
    escalation_notify_whatsapp: false,
    escalation_notify_email: false,
    escalation_notify_slack: false,
    escalation_extra_emails: [],
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
  };
}

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/alert-configurations']}>
        <AlertConfigurationsPage />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('AlertConfigurationsPage — aviso de canal sem destino (QA-155)', () => {
  beforeEach(() => useAlertConfigurationsMock.mockReset());

  it('o botao Configurar aponta para o cartao do alerta pendente', () => {
    useAlertConfigurationsMock.mockReturnValue({
      data: [configComCanalSemDestino('cfg-42')],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    const { container } = renderizar();

    const link = screen.getByText('Configurar').closest('a');
    expect(link?.getAttribute('href')).toBe('#alerta-cfg-42');
    // O destino tem de existir na tela, senao o clique continua sem efeito.
    expect(container.querySelector('#alerta-cfg-42')).not.toBeNull();
  });

  it('nao mostra o aviso quando todos os canais ligados tem destino', () => {
    useAlertConfigurationsMock.mockReturnValue({
      data: [{ ...configComCanalSemDestino('cfg-7'), whatsapp_numbers: ['+5511999999999'] }],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderizar();
    expect(screen.queryByText('Configurar')).toBeNull();
  });
});