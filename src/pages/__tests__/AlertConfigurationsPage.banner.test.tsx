import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

/**
 * QA-155 (M-073): o aviso "Canais ligados sem destino" tinha um botao "Configurar"
 * apontando para `#configuracoes` — ancora que nao existe em nenhum lugar do app.
 * Clicar nao levava a lugar nenhum. Agora ele aponta para o cartao do primeiro
 * alerta que precisa de destino.
 */
const useAlertConfigurationsMock = vi.fn();

vi.mock('@/hooks/useAlertConfigurations', () => ({
  useAlertConfigurations: () => useAlertConfigurationsMock(),
  useCreateAlertConfiguration: () => ({ mutate: vi.fn(), isPending: false }),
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
import { separarDestinos } from '../alert-configurations/separarDestinos';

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

  it('o cartao pendente abre direto no formulario do canal que falta', async () => {
    // QA-155/M-073: o botao levava a ancora do cartao e o operador ainda tinha
    // de achar o botao Editar. Agora o formulario do cartao pendente ja abre,
    // com o foco no campo do canal que falta.
    useAlertConfigurationsMock.mockReturnValue({
      data: [configComCanalSemDestino('cfg-99')],
      isLoading: false,
      error: null,
      refetch: vi.fn(),
    });
    renderizar();

    const campo = document.querySelector('input[placeholder*="5511"]') as HTMLInputElement | null;
    expect(campo, 'formulario do canal pendente nao abriu').not.toBeNull();
    // O foco entra no tick seguinte (depois do foco que o Radix aplica).
    await waitFor(() => expect(document.activeElement).toBe(campo));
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

/**
 * Campo rápido da criação: o rótulo promete "números ou grupo". Antes tudo caía
 * em `whatsapp_numbers` e o grupo nunca era enviado (o canal de grupo ficava
 * desligado). Agora o JID vai para `zapp_group_jids`.
 */
describe('AlertConfigurationsPage — destino único do campo WhatsApp', () => {
  it('separa telefone de grupo na mesma lista', () => {
    expect(separarDestinos('5541999998888, 120363021234567890@g.us')).toEqual({
      numeros: ['5541999998888'],
      grupos: ['120363021234567890@g.us'],
      invalidos: [],
    });
  });

  it('numero com DDI nao vira grupo (so entrada com `@` e grupo)', () => {
    expect(separarDestinos('+55 41 99999-8888')).toEqual({
      numeros: ['+55 41 99999-8888'],
      grupos: [],
      invalidos: [],
    });
  });

  it('grupo com JID invalido vira invalido, nao some', () => {
    expect(separarDestinos('120363021234567890@s.whatsapp.net')).toEqual({
      numeros: [],
      grupos: [],
      invalidos: ['120363021234567890@s.whatsapp.net'],
    });
  });

  it('id de grupo colado sem o sufixo vira grupo (telefone nunca passa de 15 digitos)', () => {
    expect(separarDestinos('120363021234567890')).toEqual({
      numeros: [],
      grupos: ['120363021234567890@g.us'],
      invalidos: [],
    });
  });

  it('telefone inutilizavel e recusado em vez de salvo em silencio', () => {
    expect(separarDestinos('9999, (41) 99999-8888')).toEqual({
      numeros: ['(41) 99999-8888'],
      grupos: [],
      invalidos: ['9999'],
    });
  });

  it('lista vazia ou so virgulas nao cria destino', () => {
    expect(separarDestinos(' , ')).toEqual({ numeros: [], grupos: [], invalidos: [] });
  });
});