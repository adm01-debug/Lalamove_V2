import { test, expect, type Locator, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso, type LinhasFixture } from './helpers/fluxo';

/**
 * Etapa 144 do plano de navegacao (item 652): as confirmacoes destrutivas
 * abrem um alertdialog com a consequencia escrita, o foco nasce no "Cancelar",
 * Esc fecha sem gravar e a acao so acontece no clique do botao destrutivo.
 *
 * `window.confirm` nao aparece em nenhuma delas. Se voltar, o `dialog` nativo
 * dispara e o teste falha: a spec registra os dialogos nativos e nunca os
 * aceita — um `confirm` bloqueado seria recusado, e a acao nunca aconteceria.
 *
 * As acoes cobertas aqui sao as que renderizam no navegador com fixture:
 * excluir configuracao de alerta, excluir contato, remover webhook e remover
 * dispositivo (as duas ultimas acoes do AlertDialog de ajustes do mapa tem
 * teste de componente em `MapSettingsPanel.test.tsx`; o cancelamento de pedido
 * e coberto no passo "Confirmar Cancelamento" de `fluxo-pedidos.e2e.ts`).
 */

interface Escrita {
  metodo: string;
  tabela: string;
}

/**
 * Registra toda escrita no PostgREST e responde sucesso sem gravar nada: a
 * spec prova que a requisicao so sai no clique do botao destrutivo, sem tocar
 * banco. `content-range` e `id` respondem tanto a mutacoes com `count` exato
 * (contatos) quanto as que pedem a linha de volta (configuracoes de alerta).
 */
async function capturarEscritas(page: Page): Promise<Escrita[]> {
  const escritas: Escrita[] = [];
  await page.route(/\/rest\/v1\//, (rota) => {
    const pedido = rota.request();
    if (pedido.method() === 'GET' || pedido.method() === 'HEAD') return rota.fallback();
    // Telemetria de navegacao e `POST` para `/rpc/...` e nao e escrita de negocio:
    // conta-la aqui reprovava todo dialogo so porque alguem navegou.
    const caminho = new URL(pedido.url()).pathname;
    // E167: arquivar e uma escrita de negocio feita por rpc; conta com o nome da tabela arquivada.
    const arquiva = caminho.endsWith('/rpc/arquivar_registro');
    if (caminho.startsWith('/rest/v1/rpc/') && !arquiva) return rota.fallback();
    const tabela = arquiva
      ? (pedido.postDataJSON() as { p_tabela: string }).p_tabela
      : (caminho.split('/rest/v1/')[1]?.split('/')[0] ?? '');
    escritas.push({ metodo: pedido.method(), tabela });
    return rota.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: {
        'content-range': '0-0/1',
        'access-control-expose-headers': 'content-range',
      },
      body: arquiva ? 'true' : JSON.stringify([{ id: '00000000-0000-4000-8000-0000000000ff' }]),
    });
  });
  return escritas;
}

function dialogosNativos(page: Page): string[] {
  const mensagens: string[] = [];
  page.on('dialog', async (dialogo) => {
    mensagens.push(`${dialogo.type()}: ${dialogo.message()}`);
    await dialogo.dismiss();
  });
  return mensagens;
}

async function conferirConfirmacao(
  page: Page,
  gatilho: Locator,
  opcoes: { titulo: RegExp; consequencia: RegExp; botaoDestrutivo: string; acao: Escrita },
): Promise<void> {
  const escritas = await capturarEscritas(page);
  const nativos = dialogosNativos(page);

  // Abrir e sair com Esc: o aviso aparece, o foco nasce em "Cancelar" e nada e gravado.
  await gatilho.click();
  const dialogo = page.getByRole('alertdialog');
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toContainText(opcoes.titulo);
  await expect(dialogo).toContainText(opcoes.consequencia);
  await expect(dialogo.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(dialogo).toHaveCount(0);
  expect(escritas).toEqual([]);
  expect(nativos).toEqual([]);

  // Reabrir e confirmar: a escrita sai agora, e so a dela.
  await gatilho.click();
  await expect(dialogo).toBeVisible();
  await dialogo.getByRole('button', { name: opcoes.botaoDestrutivo, exact: true }).click();
  await expect(dialogo).toHaveCount(0);
  await expect.poll(() => escritas).toEqual([opcoes.acao]);
  expect(nativos).toEqual([]);
}

const DONO_FIXTURE = '00000000-0000-4000-8000-000000000001';

const CONFIG_ALERTA: LinhasFixture = {
  alert_configurations: [
    {
      id: '00000000-0000-4000-8000-0000000000a1',
      alert_type: 'INTEGRATION_FAILURE',
      name: 'Falhas de integracao',
      channel: 'whatsapp',
      is_enabled: true,
      message_template: 'Alerta: {{mensagem}}',
      notify_whatsapp: true,
      notify_email: false,
      notify_slack: false,
      notify_n8n_webhook: false,
      notify_sms: false,
      notify_zapp_group: false,
      whatsapp_numbers: ['5511999999999'],
      email_addresses: [],
      slack_channels: [],
      sms_numbers: [],
      zapp_group_jids: [],
      n8n_webhook_url: null,
      min_interval_seconds: 0,
      dedup_window_seconds: 60,
      escalation_enabled: false,
      escalation_after_seconds: 300,
      escalation_email_addresses: [],
      escalation_whatsapp_numbers: [],
      escalation_slack_channels: [],
      fallback_channel: null,
      fallback_recipients: [],
      conditions: null,
      created_at: '2026-12-10T09:00:00.000Z',
      updated_at: '2026-12-10T09:00:00.000Z',
    },
  ],
};

const CONTATO: LinhasFixture = {
  contacts: [
    {
      id: '00000000-0000-4000-8000-0000000000c1',
      owner_id: DONO_FIXTURE,
      name: 'Cliente Teste',
      phone_e164: '+5511987654321',
      address: 'Rua Augusta, 500, Sao Paulo',
      kind: 'recipient',
      usage_count: 2,
      last_used_at: '2026-12-10T09:00:00.000Z',
      created_at: '2026-12-10T09:00:00.000Z',
      updated_at: '2026-12-10T09:00:00.000Z',
    },
  ],
};

const WEBHOOK: LinhasFixture = {
  webhook_events: [
    {
      id: '00000000-0000-4000-8000-0000000000d1',
      event_type: 'ORDER_STATUS_CHANGED',
      lalamove_order_id: 'LALA-FIXTURE-0001',
      raw_payload: { event: 'ORDER_STATUS_CHANGED' },
      processed: true,
      processed_at: '2026-12-10T09:05:00.000Z',
      error_message: null,
      received_at: '2026-12-10T09:00:00.000Z',
    },
  ],
};

const DISPOSITIVO: LinhasFixture = {
  user_devices: [
    {
      id: '00000000-0000-4000-8000-0000000000e1',
      user_id: DONO_FIXTURE,
      device_fingerprint: 'fixture-fp-1',
      ip_address: '127.0.0.1',
      user_agent: 'Mozilla/5.0 (Fixture)',
      browser: 'Chrome',
      os: 'Windows',
      device_name: 'Notebook do Joaquim',
      location_city: 'Sao Paulo',
      location_country: 'BR',
      is_trusted: true,
      first_seen_at: '2026-12-01T09:00:00.000Z',
      last_seen_at: '2026-12-10T09:00:00.000Z',
      created_at: '2026-12-01T09:00:00.000Z',
    },
  ],
};

test.describe('Confirmacoes destrutivas (etapa 144)', () => {
  test('arquivar configuracao de alerta avisa a consequencia e so grava no clique', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/alert-configurations', CONFIG_ALERTA);
    exigirAcesso(abriu);

    await conferirConfirmacao(page, page.getByRole('button', { name: 'Arquivar configuração' }).first(), {
      titulo: /Arquivar configuração/,
      consequencia: /O alerta para de ser notificado/,
      botaoDestrutivo: 'Arquivar',
      acao: { metodo: 'POST', tabela: 'alert_configurations' },
    });
  });

  test('arquivar contato avisa que o registro fica guardado e so grava no clique', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/contacts', CONTATO);
    exigirAcesso(abriu);

    await conferirConfirmacao(page, page.getByRole('button', { name: 'Arquivar Cliente Teste' }), {
      titulo: /Arquivar contato\?/,
      consequencia: /sairá da lista\. O registro fica arquivado no sistema\./,
      botaoDestrutivo: 'Arquivar',
      acao: { metodo: 'POST', tabela: 'contacts' },
    });
  });

  test('remover webhook avisa que nao pode ser desfeito e so grava no clique', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/webhooks', WEBHOOK);
    exigirAcesso(abriu);

    await conferirConfirmacao(page, page.getByTitle('Remover').first(), {
      titulo: /Remover Webhook/,
      consequencia: /fica guardado no sistema\./,
      botaoDestrutivo: 'Remover',
      acao: { metodo: 'POST', tabela: 'webhook_events' },
    });
  });

  test('remover dispositivo avisa a consequencia e so grava no clique', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/profile', DISPOSITIVO);
    exigirAcesso(abriu);

    await conferirConfirmacao(page, page.getByRole('button', { name: 'Remover dispositivo Notebook do Joaquim' }), {
      titulo: /Remover este dispositivo\?/,
      consequencia: /voltará a ser tratado como novo no próximo acesso/,
      botaoDestrutivo: 'Remover',
      acao: { metodo: 'DELETE', tabela: 'user_devices' },
    });
  });
});
