import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

vi.mock('@/hooks/useWebhookEvents', () => {
  const evento = {
    id: 'w1',
    event_type: 'ORDER_STATUS_CHANGED',
    processed: true,
    error_message: null,
    order_id: null,
    received_at: new Date().toISOString(),
    processed_at: new Date().toISOString(),
    lalamove_order_id: null,
    payload: {},
  };
  const acao = () => ({ mutateAsync: vi.fn(), isPending: false });
  return {
    WEBHOOK_PAGE_SIZE: 50,
    useWebhookEvents: () => ({ data: { rows: [evento], count: 1 }, isLoading: false, refetch: vi.fn() }),
    useWebhookCounts: () => ({ data: undefined }),
    useEventTypes: () => ({ data: [] }),
    useReprocessWebhook: acao,
    useMarkWebhookProcessed: acao,
    useDeleteWebhook: acao,
  };
});
vi.mock('@/components/webhooks/WebhookConfigPanel', () => ({ WebhookConfigPanel: () => null }));
vi.mock('@/components/webhooks/WebhookSecurityPanel', () => ({ WebhookSecurityPanel: () => null }));

import { WebhooksPage } from '@/pages/WebhooksPage';

describe('E011: reprocessar sem efeito', () => {
  it('a linha do evento aparece sem o botao Reprocessar', () => {
    render(
      <MemoryRouter>
        <WebhooksPage />
      </MemoryRouter>,
    );
    expect(screen.getAllByText(/ORDER_STATUS_CHANGED/).length).toBeGreaterThan(0);
    expect(screen.queryByTitle('Reprocessar')).toBeNull();
  });
});
