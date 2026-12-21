import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { WebhookConfigPanel } from '../WebhookConfigPanel';
import { urlWebhookLalamove } from '@/lib/lalamoveWebhookUrl';

const invokeMock = vi.fn();
const selectResult = { data: [] as unknown[], error: null as unknown };
const selectMock = vi.fn();
const toastSuccess = vi.fn();
const toastError = vi.fn();

function chain() {
  const obj = {
    select: (...args: unknown[]) => { selectMock(...args); return obj; },
    eq: () => obj,
    order: () => obj,
    limit: () => Promise.resolve(selectResult),
  };
  return obj;
}

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    from: () => chain(),
    functions: { invoke: (...args: unknown[]) => invokeMock(...args) },
  },
}));
vi.mock('sonner', () => ({
  toast: {
    success: (...args: unknown[]) => toastSuccess(...args),
    error: (...args: unknown[]) => toastError(...args),
    info: vi.fn(),
  },
}));

let admin = true;
let carregando = false;
vi.mock('@/hooks/usePermissions', () => ({
  usePermissions: () => ({ isAdmin: () => admin, isLoading: carregando }),
}));

const ATIVA = {
  id: '11111111-1111-4111-8111-111111111111',
  environment: 'production',
  url: 'https://projeto.supabase.co/functions/v1/lalamove-webhook',
  is_active: true,
  registered_at: '2026-01-19T12:00:00.000Z',
  notes: null,
};

function renderizar() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <WebhookConfigPanel />
    </QueryClientProvider>,
  );
}

describe('WebhookConfigPanel (item 697 / AI-5.4)', () => {
  beforeEach(() => {
    admin = true;
    carregando = false;
    selectResult.data = [];
    selectResult.error = null;
    invokeMock.mockReset();
    selectMock.mockReset();
    toastSuccess.mockReset();
    toastError.mockReset();
  });

  it('monta a URL do webhook do ambiente atual', () => {
    expect(urlWebhookLalamove()).toMatch(/\/functions\/v1\/lalamove-webhook$/);
  });

  it('mostra a URL ativa registrada na Lalamove', async () => {
    selectResult.data = [ATIVA];
    renderizar();
    expect(await screen.findByText(ATIVA.url)).toBeTruthy();
    expect(screen.getByText(/Ativo/)).toBeTruthy();
    const [, opcoes] = selectMock.mock.calls[0] as [string, unknown];
    expect(opcoes).toBeUndefined();
    expect(selectMock.mock.calls[0][0]).toContain('url');
  });

  it('registra a URL pela acao set-webhook da edge', async () => {
    selectResult.data = [ATIVA];
    invokeMock.mockResolvedValue({ data: { data: { success: true }, status: 200 }, error: null });
    renderizar();
    const campo = await screen.findByLabelText(/URL do webhook/i);
    fireEvent.change(campo, { target: { value: 'https://novo.supabase.co/functions/v1/lalamove-webhook' } });
    fireEvent.click(screen.getByRole('button', { name: /Registrar na Lalamove/i }));

    await waitFor(() => expect(invokeMock).toHaveBeenCalled());
    const [funcao, opcoes] = invokeMock.mock.calls[0] as [string, { body: Record<string, unknown> }];
    expect(funcao).toBe('lalamove-api');
    expect(opcoes.body).toEqual({ action: 'set-webhook', url: 'https://novo.supabase.co/functions/v1/lalamove-webhook' });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalled());
  });

  it('roda o autoteste de assinatura com orderId de teste', async () => {
    selectResult.data = [ATIVA];
    invokeMock.mockResolvedValue({ data: { data: { delivered: true, webhookStatus: 200 } }, error: null });
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /Testar assinatura/i }));

    await waitFor(() => expect(invokeMock).toHaveBeenCalled());
    const [, opcoes] = invokeMock.mock.calls[0] as [string, { body: Record<string, unknown> }];
    expect(opcoes.body.action).toBe('webhook-selftest');
    expect(String(opcoes.body.orderId)).toMatch(/^E2E-SELFTEST-/);
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith(expect.stringContaining('Assinatura validada')));
  });

  it('avisa quando o autoteste entrega mas o webhook recusa', async () => {
    selectResult.data = [ATIVA];
    invokeMock.mockResolvedValue({ data: { data: { delivered: false, webhookStatus: 401 } }, error: null });
    renderizar();
    fireEvent.click(await screen.findByRole('button', { name: /Testar assinatura/i }));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(expect.stringContaining('HTTP 401')));
  });

  it('nao aparece para quem nao e admin', async () => {
    admin = false;
    renderizar();
    await waitFor(() => expect(selectMock).not.toHaveBeenCalled());
    expect(screen.queryByText(/Webhook da Lalamove/)).toBeNull();
  });
});
