import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Fluxo de negócio — importação de histórico por CSV (etapa 186).
 *
 * O arquivo é lido no navegador: o diálogo tem de reconhecer os IDs de corrida
 * do CSV e mostrar quantos encontrou. A importação não é disparada — ela consulta
 * a Lalamove pedido por pedido.
 */
const CSV = ['orderId,status', '1234567890123456789,DELIVERED', '9876543210987654321,CANCELED'].join('\n');

test.describe('Fluxo de negócio — importar CSV', () => {
  test('CSV do Partner Portal é lido e conta as corridas encontradas', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/orders');
    exigirAcesso(abriu);

    await page.getByRole('button', { name: /Importar CSV/i }).first().click();
    const dialogo = page.getByRole('dialog');
    await expect(dialogo.getByText('Importar Histórico via CSV')).toBeVisible();

    await dialogo.locator('input[type="file"]').setInputFiles({
      name: 'historico.csv',
      mimeType: 'text/csv',
      buffer: Buffer.from(CSV, 'utf-8'),
    });

    await expect(dialogo.getByText(/IDs de corrida encontrados/)).toBeVisible({ timeout: 10_000 });

    // Fecha sem importar: a importação consulta a Lalamove corrida por corrida.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
