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
  test('novo pedido em 4 etapas só libera a cotação no fim', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/orders');
    exigirAcesso(abriu);

    await page.getByRole('button', { name: /Novo Pedido/i }).first().click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo.getByText('Passo 1 de 4')).toBeVisible();

    const continuar = () => dialogo.getByRole('button', { name: /Continuar/i });
    // UX-117/UX-119: o bloqueio da etapa atual e explicado, nao so apagado.
    await expect(continuar()).toBeDisabled();
    await expect(dialogo.getByRole('status')).toBeVisible();
    // UX-123: a cotacao so existe na ultima etapa.
    await expect(dialogo.getByRole('button', { name: /Obter Cota/i })).toHaveCount(0);

    await dialogo.getByPlaceholder('Nome do remetente').fill('Centro de Distribuição Promo');
    await dialogo.getByPlaceholder('(11) 99999-9999').first().fill('(11) 98765-4321');
    await dialogo.getByPlaceholder('Endereço de coleta').fill('Av. Paulista, 1000, São Paulo');
    await expect(continuar()).toBeEnabled({ timeout: 10_000 });
    await continuar().click();

    await expect(dialogo.getByText('Passo 2 de 4')).toBeVisible();
    await expect(continuar()).toBeDisabled();
    await dialogo.getByPlaceholder('Nome do destinatário').fill('Cliente Final');
    await dialogo.getByPlaceholder('(11) 99999-9999').first().fill('(11) 91234-5678');
    await dialogo.getByPlaceholder('Endereço de entrega').fill('Rua Augusta, 500, São Paulo');
    await expect(continuar()).toBeEnabled({ timeout: 10_000 });

    // Voltar preserva o que ja foi digitado nas etapas anteriores.
    await dialogo.getByRole('button', { name: /Voltar/i }).click();
    await expect(dialogo.getByText('Passo 1 de 4')).toBeVisible();
    await expect(dialogo.getByPlaceholder('Nome do remetente'))
      .toHaveValue('Centro de Distribuição Promo');

    // UX-126/UX-127: sair com dado digitado pede confirmacao antes de descartar.
    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    const confirmacao = page.getByRole('alertdialog');
    await expect(confirmacao.getByText(/Descartar este pedido/i)).toBeVisible();
    await confirmacao.getByRole('button', { name: /Descartar/i }).click();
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

test.describe('Rascunho do novo pedido (item 651 / UX-120 a UX-122)', () => {
  test('recarregar a pagina no meio do pedido e reabrir retoma os dados e deixa continuar', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/orders');
    exigirAcesso(abriu);

    await page.getByRole('button', { name: /Novo Pedido/i }).first().click();
    let dialogo = page.getByRole('dialog');
    await expect(dialogo.getByText('Passo 1 de 4')).toBeVisible();

    await dialogo.getByPlaceholder('Nome do remetente').fill('Centro de Distribuição Promo');
    await dialogo.getByPlaceholder('(11) 99999-9999').first().fill('(11) 98765-4321');
    await dialogo.getByPlaceholder('Endereço de coleta').fill('Av. Paulista, 1000, São Paulo');

    // UX-122: o rodape avisa que o rascunho foi gravado (debounce de 800 ms).
    await expect(dialogo.getByText(/Rascunho salvo às/)).toBeVisible({ timeout: 10_000 });

    // UX-126: o navegador avisa antes de sair; confirmar o aviso e o F5 que
    // nao pode apagar o pedido — o rascunho vive no sessionStorage.
    let avisosDeSaida = 0;
    page.on('dialog', (d) => {
      if (d.type() === 'beforeunload') avisosDeSaida += 1;
      void d.accept();
    });
    await page.reload();
    await expect.poll(() => avisosDeSaida).toBeGreaterThanOrEqual(1);
    await expect(page.getByText('Verificando autenticação...')).toHaveCount(0, { timeout: 30_000 });

    // O wizard e dirigido por `?novo=1` (etapa 148): o F5 reabre o dialogo
    // sozinho, ja com os dados do rascunho no passo 1.
    dialogo = page.getByRole('dialog');
    await expect(dialogo.getByText('Passo 1 de 4')).toBeVisible();
    await expect(dialogo.getByPlaceholder('Nome do remetente')).toHaveValue('Centro de Distribuição Promo');
    await expect(dialogo.getByPlaceholder('(11) 99999-9999').first()).toHaveValue('(11) 98765-4321');
    await expect(dialogo.getByPlaceholder('Endereço de coleta')).toHaveValue('Av. Paulista, 1000, São Paulo');

    // Retoma de onde parou: o passo 1 ja esta valido e libera o passo 2.
    const continuar = () => dialogo.getByRole('button', { name: /Continuar/i });
    await expect(continuar()).toBeEnabled({ timeout: 10_000 });
    await continuar().click();
    await expect(dialogo.getByText('Passo 2 de 4')).toBeVisible();
    await dialogo.getByPlaceholder('Nome do destinatário').fill('Cliente Final');
    await dialogo.getByPlaceholder('(11) 99999-9999').first().fill('(11) 91234-5678');
    await dialogo.getByPlaceholder('Endereço de entrega').fill('Rua Augusta, 500, São Paulo');

    // Recarregar de novo preserva tambem os dados do passo 2.
    await expect(dialogo.getByText(/Rascunho salvo às/)).toBeVisible({ timeout: 10_000 });
    await page.reload();
    await expect(page.getByText('Verificando autenticação...')).toHaveCount(0, { timeout: 30_000 });
    dialogo = page.getByRole('dialog');
    await expect(dialogo.getByText('Passo 1 de 4')).toBeVisible();
    await expect(dialogo.getByPlaceholder('Nome do remetente')).toHaveValue('Centro de Distribuição Promo');
    await expect(continuar()).toBeEnabled({ timeout: 10_000 });
    await continuar().click();
    await expect(dialogo.getByText('Passo 2 de 4')).toBeVisible();
    await expect(dialogo.getByPlaceholder('Nome do destinatário')).toHaveValue('Cliente Final');
    await expect(dialogo.getByPlaceholder('Endereço de entrega')).toHaveValue('Rua Augusta, 500, São Paulo');
  });
});
