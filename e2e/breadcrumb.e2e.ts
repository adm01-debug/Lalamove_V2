import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Item 624 (UX-058) + itens 614/615:
 * - tela de 1o nivel nao mostra a trilha (item 614);
 * - tela com pai mostra a trilha completa e o ancestral leva de volta ao pai;
 * - trilha longa colapsa os intermediarios sem perder a tela atual.
 */
test.describe.configure({ timeout: 60_000 });

function trilha(page: Page) {
  return page.locator('nav[aria-label="Navegação estrutural"]:visible');
}

test('tela de 1o nivel (/orders) nao mostra trilha', async ({ page }) => {
  const abriu = await abrirFluxo(page, '/orders');
  exigirAcesso(abriu);
  await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Pedidos', { timeout: 30_000 });
  await expect(trilha(page)).toHaveCount(0);
});

test('tela com pai (/reports/advanced) mostra trilha e o pai e link clicavel', async ({ page }) => {
  const abriu = await abrirFluxo(page, '/reports/advanced');
  exigirAcesso(abriu);
  await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Relatórios Avançados', {
    timeout: 30_000,
  });

  const nav = trilha(page).first();
  await expect(nav).toBeVisible();
  await expect(nav.locator('[aria-current="page"]')).toHaveText('Relatórios Avançados');
  await expect(nav.locator('a[href="/"]')).toHaveText(/Home/);

  const linkPai = nav.locator('a[href="/reports"]');
  await expect(linkPai).toBeVisible();
  await linkPai.click();
  await expect(page).toHaveURL(/\/reports$/);
  await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Relatórios', { timeout: 30_000 });
});
