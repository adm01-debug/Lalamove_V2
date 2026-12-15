import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

const mockSettings = vi.fn();
const mockUsage = vi.fn();
const mockRoutes = vi.fn();
const mockTemplates = vi.fn();
const mockOptouts = vi.fn();
const mockLedger = vi.fn();
const mockSendTest = vi.fn();
const mockUpdateRoute = vi.fn();

vi.mock('@/hooks/useMessaging', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useMessaging')>('@/hooks/useMessaging');
  return {
    ...actual,
    useMessagingSettings: () => mockSettings(),
    useUpdateMessagingSettings: () => ({ mutate: vi.fn(), isPending: false }),
    useMessagingUsage: () => mockUsage(),
    useNotificationRoutes: () => mockRoutes(),
    useUpdateNotificationRoute: () => ({ mutate: mockUpdateRoute, isPending: false }),
    useMessageTemplates: () => mockTemplates(),
    useSaveTemplateVersion: () => ({ mutate: vi.fn(), isPending: false }),
    useNotificationOptouts: () => mockOptouts(),
    useAddNotificationOptout: () => ({ mutate: vi.fn(), isPending: false }),
    useRemoveNotificationOptout: () => ({ mutate: vi.fn(), isPending: false }),
    useNotificationLedger: () => mockLedger(),
    useSendTestWhatsApp: () => ({ mutate: mockSendTest, isPending: false, data: undefined }),
  };
});

import MessagingSettingsPage from './MessagingSettingsPage';

const IDLE = {
  data: undefined,
  isLoading: false,
  isError: false,
  error: null,
  refetch: vi.fn(),
};

const SETTINGS_ROW = {
  id: 'default',
  whatsapp_provider: 'zapp',
  sms_provider: 'none',
  sms_fallback_after_min: 10,
  monthly_budget_cents: 0,
  shadow_mode: true,
  pilot_mode: false,
  quiet_hours_by_role: {},
  updated_at: '2026-11-24T00:00:00Z',
  updated_by: null,
};

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <MemoryRouter initialEntries={['/messaging-settings']}>
      <QueryClientProvider client={qc}>
        <MessagingSettingsPage />
      </QueryClientProvider>
    </MemoryRouter>,
  );
}

describe('MessagingSettingsPage (etapas 141-151 do plano de mensageria)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSettings.mockReturnValue(IDLE);
    mockUsage.mockReturnValue(IDLE);
    mockRoutes.mockReturnValue(IDLE);
    mockTemplates.mockReturnValue(IDLE);
    mockOptouts.mockReturnValue(IDLE);
    mockLedger.mockReturnValue(IDLE);
  });

  it('mostra carregamento enquanto a configuracao nao chegou', () => {
    mockSettings.mockReturnValue({ ...IDLE, isLoading: true });

    renderPage();

    expect(screen.getByText('Carregando...')).toBeTruthy();
  });

  it('erro de leitura mostra o motivo e o botao de tentar novamente', () => {
    const refetch = vi.fn();
    mockSettings.mockReturnValue({
      ...IDLE,
      isError: true,
      error: new Error('permission denied for table messaging_settings'),
      refetch,
    });

    renderPage();

    expect(screen.getByText(/poss.vel carregar os dados/)).toBeTruthy();
    expect(screen.getByText('permission denied for table messaging_settings')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Tentar novamente/ }));
    expect(refetch).toHaveBeenCalledTimes(1);
  });

  it('config salva lista os bloqueios que impedem o envio real', () => {
    mockSettings.mockReturnValue({ ...IDLE, data: SETTINGS_ROW });

    renderPage();

    expect(screen.getByText('zapp')).toBeTruthy();
    expect(screen.getByText('Teto mensal em R$ zerado')).toBeTruthy();
    expect(screen.getByText(/Modo sombra ligado/)).toBeTruthy();
    expect(screen.queryByText(/Nenhum bloqueio de configuracao/)).toBeNull();
  });

  it('aba de uso mostra o gasto do mes e o total de mensagens', () => {
    mockSettings.mockReturnValue({ ...IDLE, data: SETTINGS_ROW });
    mockUsage.mockReturnValue({
      ...IDLE,
      data: {
        monthCostCents: 1234,
        rows: [
          {
            day: '2026-11-23',
            channel: 'whatsapp',
            provider: 'zapp',
            messages: 5,
            segments: 6,
            cost_cents: 1234,
          },
        ],
      },
    });

    renderPage();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Uso e custo' }));

    expect(screen.getAllByText(/R\$\s*12,34/).length).toBeGreaterThan(0);
    expect(screen.getByText(/Teto n.o definido/)).toBeTruthy();
    expect(screen.getByText(/Somat.rio de messaging_usage/)).toBeTruthy();

  });

  it('teste de envio so libera com telefone valido e manda o numero normalizado', () => {
    mockSettings.mockReturnValue({ ...IDLE, data: SETTINGS_ROW });

    renderPage();

    const button = screen.getByRole('button', { name: /Enviar teste/ }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);

    fireEvent.change(screen.getByLabelText('Telefone de teste'), {
      target: { value: '(41) 99999-8888' },
    });
    expect(button.disabled).toBe(false);

    fireEvent.click(button);

    expect(mockSendTest).toHaveBeenCalledTimes(1);
    expect(mockSendTest.mock.calls[0][0]).toEqual({ phone: '41999998888' });
  });
});

const ROUTE_ROW = {
  event: 'ORDER_CANCELLED',
  role: 'driver',
  channels: ['whatsapp', 'sms'],
  fallback_after_min: 0,
  requires_reply: false,
  reply_timeout_min: null,
  is_enabled: true,
  updated_at: '2026-11-24T00:00:00Z',
  updated_by: null,
};

describe('rotas de notificacao (etapas 133/135)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSettings.mockReturnValue({ ...IDLE, data: SETTINGS_ROW });
    mockUsage.mockReturnValue(IDLE);
    mockRoutes.mockReturnValue({ ...IDLE, data: [ROUTE_ROW] });
    mockTemplates.mockReturnValue(IDLE);
    mockOptouts.mockReturnValue(IDLE);
    mockLedger.mockReturnValue(IDLE);
  });

  it('salva role, canais reordenados e manda timeout vazio como null', () => {
    renderPage();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Rotas' }));

    fireEvent.click(screen.getByRole('button', { name: 'mover sms para cima' }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));

    expect(mockUpdateRoute).toHaveBeenCalledTimes(1);
    expect(mockUpdateRoute.mock.calls[0][0]).toEqual({
      event: 'ORDER_CANCELLED',
      role: 'driver',
      patch: {
        channels: ['sms', 'whatsapp'],
        requires_reply: false,
        fallback_after_min: 0,
        reply_timeout_min: null,
      },
    });
  });

  it('exigir resposta sem prazo bloqueia o salvamento', () => {
    renderPage();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Rotas' }));

    fireEvent.click(screen.getByLabelText('exige resposta'));
    fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));

    expect(mockUpdateRoute).not.toHaveBeenCalled();
  });

  it('canal pode ser removido e adicionado na ordem escolhida', () => {
    renderPage();
    fireEvent.mouseDown(screen.getByRole('tab', { name: 'Rotas' }));

    fireEvent.click(screen.getByRole('button', { name: 'remover whatsapp' }));
    fireEvent.click(screen.getByRole('button', { name: /Salvar/ }));

    expect(mockUpdateRoute.mock.calls[0][0].patch.channels).toEqual(['sms']);
  });
});
