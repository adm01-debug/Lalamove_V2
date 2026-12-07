import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso, type LinhasFixture } from './helpers/fluxo';

/**
 * Fluxos de negócio de pedido (etapa 186).
 *
 *  - criar pedido: "Obter Cotação" só libera com remetente, destinatário,
 *    endereços, telefones e guardião válidos. A cotação em si não é disparada —
 *    é chamada real à Lalamove.
 *  - detalhe/cancelamento: abrir o detalhe de um pedido em rota (cancelável pela
 *    matriz da v3) e ver o passo "Confirmar Cancelamento" sem confirmar.
 */

/** Pedido em rota: `ON_GOING` é o último estado ainda cancelável antes da coleta. */
const PEDIDO_CANCELAVEL: LinhasFixture = {
  lalamove_orders: [
    {
      id: '00000000-0000-4000-8000-0000000000aa',
      lalamove_id: 'LALA-FIXTURE-0001',
      internal_order_id: 'PROMO-0001',
      status: 'ON_GOING',
      pickup_address: 'Av. Paulista, 1000, São Paulo',
      delivery_address: 'Rua Augusta, 500, São Paulo',
      customer_name: 'Cliente Final',
      customer_phone: '(11) 91234-5678',
      scheduled_at: '2026-12-10T10:00:00.000Z',
      estimated_delivery: '2026-12-10T12:00:00.000Z',
      actual_delivery: null,
      driver_id: '00000000-0000-4000-8000-0000000000bb',
      drivers: { name: 'Motorista Fixture', phone: '(11) 90000-0000' },
      vehicle_type: 'MOTORCYCLE',
      total_cost: 42.5,
      currency: 'BRL',
      tags: [],
      share_link: null,
      created_at: '2026-12-10T09:00:00.000Z',
      updated_at: '2026-12-10T09:10:00.000Z',
    },
  ],
};

test.describe('Fluxo de negócio — pedidos', () => {
  test('novo pedido só libera a cotação com os obrigatórios preenchidos', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/orders');
    exigirAcesso(abriu);

    await page.getByRole('button', { name: /Novo Pedido/i }).first().click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo.getByText('Preencha os dados para solicitar uma cotação.')).toBeVisible();

    const cotar = dialogo.getByRole('button', { name: /Obter Cotação/i });
    await expect(cotar).toBeDisabled();

    await dialogo.getByPlaceholder('Nome do remetente').fill('Centro de Distribuição Promo');
    await dialogo.getByPlaceholder('(11) 99999-9999').first().fill('(11) 98765-4321');
    await dialogo.getByPlaceholder('Endereço de coleta').fill('Av. Paulista, 1000, São Paulo');
    await expect(cotar).toBeDisabled();

    await dialogo.getByPlaceholder('Nome do destinatário').fill('Cliente Final');
    await dialogo.getByPlaceholder('(11) 99999-9999').nth(1).fill('(11) 91234-5678');
    await dialogo.getByPlaceholder('Endereço de entrega').fill('Rua Augusta, 500, São Paulo');

    await expect(cotar).toBeEnabled({ timeout: 10_000 });

    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('detalhe do pedido mostra o estado de cancelamento quando o pedido é cancelável', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/orders', PEDIDO_CANCELAVEL);
    exigirAcesso(abriu);

    const verDetalhes = page.getByRole('button', { name: 'Ver Detalhes' }).first();
    await expect(verDetalhes).toBeVisible({ timeout: 20_000 });
    await verDetalhes.click();
    const detalhe = page.getByRole('dialog');
    await expect(detalhe).toBeVisible({ timeout: 20_000 });

    const cancelar = detalhe.getByRole('button', { name: 'Cancelar Pedido' });
    await expect(cancelar).toBeVisible();

    await cancelar.click();
    await expect(detalhe.getByRole('button', { name: 'Confirmar Cancelamento' })).toBeVisible();

    // Fecha sem confirmar: o cancelamento real altera pedido na Lalamove.
    await detalhe.getByRole('button', { name: 'Fechar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
