import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
import { AlertConfigCard } from './AlertConfigCard';
import type { AlertConfiguration } from '@/hooks/useAlertConfigurations';

const { mockMutate } = vi.hoisted(() => ({ mockMutate: vi.fn() }));

vi.mock('@/hooks/useAlertConfigurations', () => ({
  useUpdateAlertConfiguration: () => ({ mutate: mockMutate, isPending: false }),
  useDeleteAlertConfiguration: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock('@/hooks/useTestNotification', () => ({
  useTestNotification: () => ({ mutate: vi.fn(), isPending: false }),
}));

function makeConfig(over: Partial<AlertConfiguration> = {}): AlertConfiguration {
  return {
    id: 'cfg-1',
    alert_type: 'DRIVER_APPROACHING_PICKUP' as AlertConfiguration['alert_type'],
    name: null,
    channel: 'whatsapp',
    is_enabled: true,
    message_template:
      'Olá {{pickup_contact_name}}, o motorista {{driver_name}} ({{driver_plate}}) chega em ~{{eta_min}} min.',
    notify_whatsapp: true,
    notify_email: false,
    notify_sms: false,
    sms_numbers: null,
    notify_slack: false,
    notify_n8n_webhook: false,
    notify_zapp_group: false,
    notify_zapp_message: false,
    zapp_recipients: null,
    zapp_group_jids: [],
    whatsapp_numbers: null,
    email_addresses: null,
    slack_channels: null,
    n8n_webhook_url: null,
    min_interval_seconds: 300,
    dedup_window_seconds: 300,
    escalation_enabled: false,
    escalation_after_seconds: 600,
    escalation_email_addresses: null,
    escalation_whatsapp_numbers: null,
    escalation_slack_channels: null,
    fallback_channel: null,
    fallback_recipients: null,
    conditions: null,
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...over,
  };
}

describe('AlertConfigCard — eventos geo (etapa 72)', () => {
  it('mostra rótulo em PT-BR para os 8 tipos geo, não o alert_type cru', () => {
    const cases: Array<[string, string]> = [
      ['DRIVER_APPROACHING_PICKUP', 'Motorista aproximando da coleta'],
      ['DRIVER_ARRIVED_PICKUP', 'Motorista chegou na coleta'],
      ['DRIVER_APPROACHING_DELIVERY', 'Motorista aproximando da entrega'],
      ['DRIVER_ARRIVED_DELIVERY', 'Motorista chegou na entrega'],
      ['ETA_DELAY', 'Atraso previsto pelo ETA'],
      ['SUPPLIER_DELAY_NOTICE', 'Aviso de atraso ao fornecedor'],
      ['MISSING_POD', 'POD não anexado'],
      ['GEO_BUDGET_WARNING', 'Orçamento geo próximo do limite'],
    ];
    for (const [type, label] of cases) {
      const { unmount } = render(
        <AlertConfigCard
          config={makeConfig({ alert_type: type as AlertConfiguration['alert_type'] })}
          index={0}
        />,
      );
      expect(screen.getByText(label)).toBeTruthy();
      unmount();
    }
  });

  it('renderiza o preview com os valores de exemplo, sem deixar {{ }} no texto', () => {
    render(<AlertConfigCard config={makeConfig()} index={0} />);
    fireEvent.click(screen.getByLabelText('Editar configuração'));
    const preview = document.querySelector('.whitespace-pre-wrap');
    expect(preview).not.toBeNull();
    expect(preview!.textContent).toContain('João Silva');
    expect(preview!.textContent).toContain('ABC1D23');
    expect(preview!.textContent).not.toContain('{{');
  });

  it('preserva variável desconhecida no preview em vez de apagar', () => {
    render(
      <AlertConfigCard
        config={makeConfig({ message_template: 'Oi {{variavel_inexistente}}' })}
        index={0}
      />,
    );
    fireEvent.click(screen.getByLabelText('Editar configuração'));
    const preview = document.querySelector('.whitespace-pre-wrap');
    expect(preview!.textContent).toContain('{{variavel_inexistente}}');
  });
});

describe('AlertConfigCard — configuração de alerta (etapa 191)', () => {
  beforeEach(() => mockMutate.mockReset());

  function abrirEdicao() {
    fireEvent.click(screen.getByLabelText('Editar configuração'));
  }
  function campo(placeholder: RegExp): HTMLInputElement {
    // Etapa 78: WhatsApp e SMS compartilham o mesmo placeholder
    // ("5511999999999, ..."), então o campo de WhatsApp é o primeiro.
    return screen.getAllByPlaceholderText(placeholder)[0] as HTMLInputElement;
  }
  function campoSms(): HTMLInputElement {
    return screen.getAllByPlaceholderText(/^5511/)[1] as HTMLInputElement;
  }

  it('reabre o formulário com os valores atuais, descartando o que foi digitado e não salvo', () => {
    const config = makeConfig({
      whatsapp_numbers: ['5511999999999'],
      email_addresses: ['a@b.com'],
    });
    render(<AlertConfigCard config={config} index={0} />);

    abrirEdicao();
    fireEvent.change(campo(/^5511/), { target: { value: '5511888888888' } });
    fireEvent.click(screen.getByText('Cancelar'));

    // Item 235: fechar com alteracao nao salva pergunta antes de descartar.
    fireEvent.click(screen.getByText('Descartar'));

    abrirEdicao();
    expect(campo(/^5511/).value).toBe('5511999999999');
    expect(campo(/@empresa/).value).toBe('a@b.com');
  });

  it('pede confirmacao antes de descartar edicao nao salva (item 235)', () => {
    render(
      <AlertConfigCard config={makeConfig({ whatsapp_numbers: ['5511999999999'] })} index={0} />,
    );
    abrirEdicao();
    fireEvent.change(campo(/^5511/), { target: { value: '5511888888888' } });
    fireEvent.click(screen.getByText('Cancelar'));

    // O dialogo de edicao continua aberto e o aviso pede confirmacao.
    expect(screen.getByText('Descartar as alteracoes?')).toBeTruthy();
    expect(campo(/^5511/).value).toBe('5511888888888');
    expect(mockMutate).not.toHaveBeenCalled();

    // "Continuar editando" volta ao formulario com o que foi digitado.
    fireEvent.click(screen.getByText('Continuar editando'));
    expect(screen.queryByText('Descartar as alteracoes?')).toBeNull();
    expect(campo(/^5511/).value).toBe('5511888888888');
  });

  it('fecha direto quando o formulario nao foi alterado (item 235)', () => {
    render(
      <AlertConfigCard config={makeConfig({ whatsapp_numbers: ['5511999999999'] })} index={0} />,
    );
    abrirEdicao();
    fireEvent.click(screen.getByText('Cancelar'));

    expect(screen.queryByText('Descartar as alteracoes?')).toBeNull();
    expect(screen.queryByPlaceholderText(/^5511/)).toBeNull();
  });

  it('mantém o diálogo aberto enquanto salva e só fecha no sucesso', () => {
    render(<AlertConfigCard config={makeConfig()} index={0} />);
    abrirEdicao();
    fireEvent.change(campo(/^5511/), { target: { value: '5511977776666' } });
    fireEvent.click(screen.getByText('Salvar'));

    expect(mockMutate).toHaveBeenCalledTimes(1);
    expect(campo(/^5511/).value).toBe('5511977776666');

    const [, opcoes] = mockMutate.mock.calls[0];
    expect(opcoes?.onSuccess).toBeTypeOf('function');
    act(() => opcoes.onSuccess());
    expect(screen.queryByPlaceholderText(/^5511/)).toBeNull();
  });

  it('normaliza os números de SMS ao salvar e ignora telefone inválido (etapa 78)', () => {
    render(<AlertConfigCard config={makeConfig()} index={0} />);
    abrirEdicao();
    fireEvent.change(campoSms(), { target: { value: '(41) 99999-8888, 1234' } });
    fireEvent.click(screen.getByText('Salvar'));

    const [variaveis] = mockMutate.mock.calls[0];
    expect(variaveis.updates.sms_numbers).toEqual(['+5541999998888']);
  });

  it('envia a versão carregada como trava e descarta destinatário vazio de vírgula final', () => {
    const config = makeConfig({ updated_at: '2026-03-01T10:00:00Z' });
    render(<AlertConfigCard config={config} index={0} />);
    abrirEdicao();
    fireEvent.change(campo(/@empresa/), { target: { value: 'x@y.com, ' } });
    fireEvent.change(campo(/^#/), { target: { value: '#alertas,' } });
    fireEvent.click(screen.getByText('Salvar'));

    const [payload] = mockMutate.mock.calls[0];
    expect(payload.esperadoUpdatedAt).toBe('2026-03-01T10:00:00Z');
    expect(payload.updates.email_addresses).toEqual(['x@y.com']);
    expect(payload.updates.slack_channels).toEqual(['#alertas']);
  });

  it('salva grupo de trabalho (@g.us) junto com telefone, sem descartar o grupo', () => {
    // Decisão do dono (14/12/2026): aviso a grupo de trabalho sai pelo WhatsApp
    // do Zapp. Antes o group JID era descartado como "telefone inválido" e o
    // operador não tinha como cadastrar o grupo.
    render(<AlertConfigCard config={makeConfig()} index={0} />);
    abrirEdicao();
    fireEvent.change(campo(/^5511/), {
      target: { value: '(41) 99999-8888, 120363000000000000@g.us' },
    });
    fireEvent.click(screen.getByText('Salvar'));

    const [payload] = mockMutate.mock.calls[0];
    expect(payload.updates.whatsapp_numbers).toEqual(['+5541999998888', '120363000000000000@g.us']);
  });
});

describe('AlertConfigCard — Zapp (grupos)', () => {
  beforeEach(() => mockMutate.mockReset());

  it('aceita o id sem sufixo e recusa contato (@s.whatsapp.net) no lugar de grupo', () => {
    render(
      <AlertConfigCard
        config={makeConfig({ notify_zapp_group: true, zapp_group_jids: ['120363000000000001@g.us'] })}
        index={0}
      />,
    );
    fireEvent.click(screen.getByLabelText('Editar configuração'));
    fireEvent.change(screen.getByDisplayValue('120363000000000001@g.us'), {
      target: { value: '120363000000000002, 5541999998888@s.whatsapp.net' },
    });
    fireEvent.click(screen.getByText('Salvar'));

    const [payload] = mockMutate.mock.calls[0];
    expect(payload.updates.zapp_group_jids).toEqual(['120363000000000002@g.us']);
  });
});

describe('AlertConfigCard — escalonamento (etapa 237)', () => {
  beforeEach(() => mockMutate.mockReset());

  it('permite ligar o escalonamento, que não tinha nenhuma entrada na UI', () => {
    render(<AlertConfigCard config={makeConfig({ escalation_enabled: false })} index={0} />);

    fireEvent.click(screen.getByRole('switch', { name: /Escalonar se ninguém reconhecer/i }));

    expect(mockMutate).toHaveBeenCalledWith({ id: 'cfg-1', updates: { escalation_enabled: true } });
  });

  it('desliga o escalonamento já ligado', () => {
    render(<AlertConfigCard config={makeConfig({ escalation_enabled: true })} index={0} />);

    fireEvent.click(screen.getByRole('switch', { name: /Escalonar se ninguém reconhecer/i }));

    expect(mockMutate).toHaveBeenCalledWith({
      id: 'cfg-1',
      updates: { escalation_enabled: false },
    });
  });

  it('mostra o prazo em minutos vindo de escalation_after_seconds', () => {
    render(<AlertConfigCard config={makeConfig({ escalation_after_seconds: 900 })} index={0} />);
    expect(screen.getByText(/após 15 min/)).toBeTruthy();
  });

  it('liga o canal SMS, que existia no banco sem nenhuma entrada na tela (etapa 78)', () => {
    render(<AlertConfigCard config={makeConfig({ notify_sms: false })} index={0} />);

    const rotulo = screen.getByText('SMS');
    const chip = rotulo.closest('.rounded-xl') as HTMLElement;
    expect(chip).toBeTruthy();
    fireEvent.click(chip.querySelector('[role="switch"]') as HTMLElement);

    expect(mockMutate).toHaveBeenCalledWith({ id: 'cfg-1', updates: { notify_sms: true } });
  });

  it('mostra os números de SMS configurados na lista de destinatários (etapa 78)', () => {
    const config = makeConfig({ notify_sms: true, sms_numbers: ['5541999998888'] });
    render(<AlertConfigCard config={config} index={0} />);

    expect(screen.getAllByText('SMS').length).toBeGreaterThan(0);
    fireEvent.click(screen.getByText(/Ver destinatários configurados/i));
    expect(screen.getByText('5541999998888')).toBeTruthy();
  });
});

describe('AlertConfigCard — canal Zapp colaborador (DP)', () => {
  beforeEach(() => mockMutate.mockReset());

  function abrirEdicao() {
    fireEvent.click(screen.getByLabelText('Editar configuração'));
  }
  function campoZapp(): HTMLInputElement {
    return screen.getAllByPlaceholderText(/maria@/)[0] as HTMLInputElement;
  }

  it('liga o canal Zapp (colaborador), que existia no banco sem entrada na tela', () => {
    render(<AlertConfigCard config={makeConfig({ notify_zapp_message: false })} index={0} />);

    const rotulo = screen.getByText('Zapp (colaborador)');
    const chip = rotulo.closest('.rounded-xl') as HTMLElement;
    expect(chip).toBeTruthy();
    fireEvent.click(chip.querySelector('[role="switch"]') as HTMLElement);

    expect(mockMutate).toHaveBeenCalledWith({
      id: 'cfg-1',
      updates: { notify_zapp_message: true },
    });
  });

  it('salva telefone normalizado, e-mail em minúsculas e grupo, e ignora inválido', () => {
    render(<AlertConfigCard config={makeConfig()} index={0} />);
    abrirEdicao();
    fireEvent.change(campoZapp(), {
      target: {
        value: '(41) 99999-8888, Maria@Promo.com.br, 120363000000000000@g.us, 1234, a@b',
      },
    });
    fireEvent.click(screen.getByText('Salvar'));

    const [payload] = mockMutate.mock.calls[0];
    expect(payload.updates.zapp_recipients).toEqual([
      '+5541999998888',
      'maria@promo.com.br',
      '120363000000000000@g.us',
    ]);
  });

  it('reabre o formulário com os destinatários já configurados do canal', () => {
    render(
      <AlertConfigCard
        config={makeConfig({
          notify_zapp_message: true,
          zapp_recipients: ['maria@promo.com.br', '+5541999998888'],
        })}
        index={0}
      />,
    );
    abrirEdicao();
    expect(campoZapp().value).toBe('maria@promo.com.br, +5541999998888');
  });

  it('mostra os destinatários do canal na lista de destinatários configurados', () => {
    render(
      <AlertConfigCard
        config={makeConfig({
          notify_zapp_message: true,
          zapp_recipients: ['maria@promo.com.br'],
        })}
        index={0}
      />,
    );
    fireEvent.click(screen.getByText(/Ver destinatários configurados/i));
    expect(screen.getByText('maria@promo.com.br')).toBeTruthy();
  });
});
