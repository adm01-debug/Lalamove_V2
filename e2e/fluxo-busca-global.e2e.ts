import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Fluxo de negócio — busca global (etapa 186).
 *
 * Ctrl+K abre a paleta de comando em qualquer rota autenticada, e a partir dela
 * o usuário navega sem usar o menu. A busca por texto não consulta a Lalamove:
 * pedidos já carregados são filtrados no cliente.
 */
test.describe('Fluxo de negócio — busca global', () => {
  test('Ctrl+K abre a paleta e Esc fecha', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/orders');
    exigirAcesso(abriu);

    await expect(page.getByText('Pedidos').first()).toBeVisible({ timeout: 20_000 });

    await page.keyboard.press('Control+k');
    const campo = page.getByPlaceholder('Buscar pedidos, motoristas, alertas ou navegar...');
    await expect(campo).toBeVisible({ timeout: 10_000 });
    await expect(campo).toBeFocused();

    await campo.fill('zzz-sem-resultado');
    await expect(page.getByText(/Nenhum resultado|Sem resultados/i).first()).toBeVisible({ timeout: 10_000 });

    await page.keyboard.press('Escape');
    await expect(campo).toHaveCount(0);
  });
});
