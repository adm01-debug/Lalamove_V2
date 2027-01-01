import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { channelColors, channelIcons, channelLabels } from './notificationHistory/labels';

const filtros = vi.fn();
vi.mock('@/hooks/useNotificationHistory', async () => {
  const actual = await vi.importActual<typeof import('@/hooks/useNotificationHistory')>('@/hooks/useNotificationHistory');
  return {
    ...actual,
    useNotificationStats: () => ({ data: { total: 0, sent: 0, delivered: 0, failed: 0, pending: 0, byChannel: {} }, isLoading: false }),
    useNotificationHistory: (f: unknown) => {
      filtros(f);
      return { data: [], isLoading: false, error: null, refetch: vi.fn() };
    },
    usePendingGeoEvents: () => ({ data: [], isLoading: false }),
  };
});

import { NotificationHistoryPage } from './NotificationHistoryPage';

function abrir(url: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(<MemoryRouter initialEntries={[url]}><QueryClientProvider client={qc}><NotificationHistoryPage /></QueryClientProvider></MemoryRouter>);
}

// Nomes gravados em alerts_sent.channel por send-notification (CHECK alerts_sent_channel_valid).
describe('NotificationHistoryPage — canais do Zapp', () => {
  beforeEach(() => filtros.mockClear());

  it.each(['zapp_grupo', 'zapp_message'])('%s filtra o historico e tem rotulo, icone e cor', (canal) => {
    abrir(`/notification-history?canal=${canal}`);
    expect(filtros).toHaveBeenLastCalledWith(expect.objectContaining({ channel: canal }));
    expect(channelLabels[canal]).toMatch(/^Zapp/);
    expect(channelIcons[canal]).toBeTruthy();
    expect(channelColors[canal]).toBeTruthy();
  });

  it('canal desconhecido na URL volta para todos', () => {
    abrir('/notification-history?canal=inexistente');
    expect(filtros).toHaveBeenLastCalledWith(expect.objectContaining({ channel: 'ALL' }));
  });
});
