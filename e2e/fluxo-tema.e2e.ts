import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Fluxo de negócio — tema (etapa 186).
 *
 * O seletor vive no header do app autenticado (`AppLayout` -> `Header`), por isso
 * o teste exige sessão. Escolher "Escuro" aplica a classe `dark` no <html> e
 * persiste a preferência, para o usuário não reconfigurar a cada login.
 */
test.describe('Fluxo de negócio — tema', () => {
  test('escolher Escuro aplica a classe dark e persiste a preferência', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/');
    exigirAcesso(abriu);

    await page.getByRole('button', { name: 'Alterar tema' }).click();
    await page.getByRole('menuitem', { name: 'Escuro' }).click();

    await expect(page.locator('html')).toHaveClass(/dark/, { timeout: 10_000 });
    expect(await page.evaluate(() => window.localStorage.getItem('lalamove-guardian-theme'))).toBe('dark');

    await page.getByRole('button', { name: 'Alterar tema' }).click();
    await page.getByRole('menuitem', { name: 'Claro' }).click();

    await expect(page.locator('html')).not.toHaveClass(/dark/, { timeout: 10_000 });
    expect(await page.evaluate(() => window.localStorage.getItem('lalamove-guardian-theme'))).toBe('light');
  });
});
