import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso, type LinhasFixture } from './helpers/fluxo';

/**
 * Item 547 (MSG-146): fluxo ponta a ponta de mensageria no detalhe do pedido.
 *
 * Cobre o caminho que o motorista vive — pedido criado, M1 (briefing de
 * atribuicao) enviado, resposta do motorista chegando pelo callback do Zapp e
 * a linha do tempo de status — tudo pelo que a tela le do ledger
 * `notification_messages` e de `lalamove_status_history`.
 *
 * Deterministico: a sessao e sintetica e as tabelas vem de fixture (nenhuma
 * escrita, nenhum envio real). O link `?pedido=<id>` abre o detalhe direto.
 */

const PEDIDO_ID = '00000000-0000-4000-8000-0000000000c1';
const MOTORISTA_ID = '00000000-0000-4000-8000-0000000000bb';

const PEDIDO: LinhasFixture = {
  lalamove_orders: [
    {
      id: PEDIDO_ID,
      lalamove_id: 'LALA-FIXTURE-0146',
      internal_order_id: 'PROMO-0146',
      status: 'DELIVERING',
      pickup_address: 'Av. Paulista, 1000, São Paulo',
      delivery_address: 'Rua Augusta, 500, São Paulo',
      customer_name: 'Cliente Final',
      customer_phone: '(11) 91234-5678',
      scheduled_at: '2026-12-10T10:00:00.000Z',
      estimated_delivery: '2026-12-10T12:00:00.000Z',
      actual_delivery: null,
      driver_id: MOTORISTA_ID,
      drivers: {
        name: 'Motorista Fixture',
        phone: '(11) 90000-0000',
        lalamove_id: 'LALA-DRV-1',
      },
      vehicle_type: 'MOTORCYCLE',
      total_cost: 42.5,
      currency: 'BRL',
      tags: [],
      share_link: null,
      created_at: '2026-12-10T09:00:00.000Z',
      updated_at: '2026-12-10T09:40:00.000Z',
    },
  ],
  lalamove_status_history: [
    {
      id: '00000000-0000-4000-8000-0000000000a1',
      order_id: PEDIDO_ID,
      status: 'ASSIGNING_DRIVER',
      old_status: null,
      changed_by: 'webhook',
      change_reason: 'ORDER_CREATED',
      notes: null,
      created_at: '2026-12-10T09:00:00.000Z',
    },
    {
      id: '00000000-0000-4000-8000-0000000000a2',
      order_id: PEDIDO_ID,
      status: 'ON_GOING',
      old_status: 'ASSIGNING_DRIVER',
      changed_by: 'webhook',
      change_reason: 'DRIVER_ASSIGNED',
      notes: null,
      created_at: '2026-12-10T09:05:00.000Z',
    },
    {
      id: '00000000-0000-4000-8000-0000000000a3',
      order_id: PEDIDO_ID,
      status: 'PICKED_UP',
      old_status: 'ON_GOING',
      changed_by: 'webhook',
      change_reason: 'PICKUP_CONFIRMED',
      notes: null,
      created_at: '2026-12-10T09:30:00.000Z',
    },
    {
      id: '00000000-0000-4000-8000-0000000000a4',
      order_id: PEDIDO_ID,
      status: 'DELIVERING',
      old_status: 'PICKED_UP',
      changed_by: 'webhook',
      change_reason: 'DELIVERY_STARTED',
      notes: null,
      created_at: '2026-12-10T09:40:00.000Z',
    },
  ],
};

/** M1 (DRIVER_ASSIGNED) enviado e a resposta "1" do motorista no mesmo pedido. */
const MENSAGENS: LinhasFixture = {
  notification_messages: [
    {
      id: '00000000-0000-4000-8000-0000000000b2',
      order_id: PEDIDO_ID,
      driver_id: MOTORISTA_ID,
      event: 'MESSAGE_INBOUND',
      direction: 'inbound',
      channel: 'whatsapp',
      status: 'delivered',
      role: 'driver',
      template_key: null,
      body_preview: '1',
      recipient_phone: '+5511900000000',
      error_code: null,
      sent_at: null,
      delivered_at: '2026-12-10T09:35:00.000Z',
      read_at: null,
      failed_at: null,
      cost_cents: null,
      metadata: { reason: 'texto_livre' },
      occurred_at: '2026-12-10T09:35:00.000Z',
      created_at: '2026-12-10T09:35:00.000Z',
    },
    {
      id: '00000000-0000-4000-8000-0000000000b1',
      order_id: PEDIDO_ID,
      driver_id: MOTORISTA_ID,
      event: 'DRIVER_ASSIGNED',
      direction: 'outbound',
      channel: 'whatsapp',
      status: 'delivered',
      role: 'driver',
      template_key: 'M1_BRIEFING_ATRIBUICAO',
      body_preview: 'Promo Brindes - pedido PROMO-0146. Ola, Motorista Fixture!',
      recipient_phone: '+5511900000000',
      error_code: null,
      sent_at: '2026-12-10T09:05:00.000Z',
      delivered_at: '2026-12-10T09:05:02.000Z',
      read_at: null,
      failed_at: null,
      cost_cents: 8,
      metadata: {},
      occurred_at: '2026-12-10T09:05:00.000Z',
      created_at: '2026-12-10T09:05:00.000Z',
    },
  ],
};

test.describe('Fluxo de negócio — mensageria do pedido', () => {
  test('pedido enviado (M1), resposta do motorista e linha do tempo no detalhe', async ({ page }) => {
    const abriu = await abrirFluxo(page, `/orders?pedido=${PEDIDO_ID}`, {
      ...PEDIDO,
      ...MENSAGENS,
    });
    exigirAcesso(abriu);

    const detalhe = page.getByRole('dialog');
    await expect(detalhe).toBeVisible({ timeout: 20_000 });

    // Pedido -> 1a mensagem: o briefing M1 saiu pelo WhatsApp e foi entregue.
    await expect(detalhe.getByText('Comunicação com o motorista')).toBeVisible();
    await expect(detalhe.getByText('2 mensagem(ns)')).toBeVisible();

    const conversa = detalhe.locator('ul li');
    await expect(conversa).toHaveCount(2);
    // A conversa aparece da mais recente para a mais antiga: a resposta veio depois do M1.
    await expect(conversa.nth(0)).toContainText('MESSAGE_INBOUND');
    await expect(conversa.nth(0).getByLabel('Mensagem recebida')).toBeVisible();
    await expect(conversa.nth(0)).toContainText('Entregue');
    await expect(conversa.nth(0).locator('p')).toHaveText('1');

    await expect(conversa.nth(1)).toContainText('DRIVER_ASSIGNED');
    await expect(conversa.nth(1).getByLabel('Mensagem enviada')).toBeVisible();
    await expect(conversa.nth(1)).toContainText('Entregue');
    await expect(conversa.nth(1)).toContainText('M1_BRIEFING_ATRIBUICAO');
    await expect(conversa.nth(1)).toContainText('Promo Brindes - pedido PROMO-0146');

    // A ultima palavra foi do motorista: o pedido avisa que ha resposta para o operador ler.
    await expect(detalhe.getByText('Aguardando operador').first()).toBeVisible();

    // Linha do tempo: o trilho oficial mostra ate onde o pedido chegou.
    await expect(detalhe.getByText('Timeline de Status')).toBeVisible();
    const trilho = detalhe.getByLabel('Progresso oficial do pedido');
    await expect(trilho).toBeVisible();
    for (const etapa of ['Buscando motorista', 'Motorista a caminho', 'Coletado', 'Em entrega', 'Concluído']) {
      await expect(trilho.getByText(etapa)).toBeVisible();
    }
  });

  test('sem resposta do motorista o pedido nao pede operador', async ({ page }) => {
    const abriu = await abrirFluxo(page, `/orders?pedido=${PEDIDO_ID}`, {
      lalamove_orders: PEDIDO.lalamove_orders,
      notification_messages: [MENSAGENS.notification_messages[1]],
    });
    exigirAcesso(abriu);

    const detalhe = page.getByRole('dialog');
    await expect(detalhe).toBeVisible({ timeout: 20_000 });
    await expect(detalhe.getByText('1 mensagem(ns)')).toBeVisible();
    await expect(detalhe.getByText('DRIVER_ASSIGNED')).toBeVisible();
    await expect(detalhe.getByText('Aguardando operador')).toHaveCount(0);
    // Sem historico de status nao aparece erro de leitura.
    await expect(detalhe.getByText('Sem transições registradas ainda.')).toHaveCount(1);
  });
});
