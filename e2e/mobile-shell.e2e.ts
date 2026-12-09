import { test, expect } from '@playwright/test';
import { ensureSignedOut, expectRedirectToAuth } from './helpers/auth';

/**
 * Shell responsivo nos aparelhos de referência (etapa 185).
 *
 * Roda nos projetos `Pixel 7` e `iPhone 14` do `playwright.config.ts`. O shell
 * público precisa funcionar no celular sem depender de sessão: login legível,
 * campos tocáveis e sem rolagem horizontal.
 */

test.describe('Shell mobile', () => {
  test.beforeEach(async ({ page }) => {
    await ensureSignedOut(page);
  });

  test('a tela de login abre no celular sem rolagem horizontal', async ({ page }, testInfo) => {
    await page.goto('/auth');
    await expect(page.getByRole('heading', { name: 'Lalamove Intelligence' })).toBeVisible();

    // Largura de referência do projeto (Pixel 7 = 412, iPhone 14 = 390).
    const largura = page.viewportSize()!.width;
    expect(largura).toBeLessThan(500);
    expect(testInfo.project.name).toMatch(/Pixel 7|iPhone 14/);

    const campoEmail = page.getByLabel(/e-?mail/i).first();
    await expect(campoEmail).toBeVisible();
    const caixa = await campoEmail.boundingBox();
    expect(caixa).not.toBeNull();
    // Alvo de toque confortável (>= 40px de altura) e dentro da tela.
    expect(caixa!.height).toBeGreaterThanOrEqual(40);
    expect(caixa!.x).toBeGreaterThanOrEqual(0);
    expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura);

    const rolagem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(rolagem).toBeLessThanOrEqual(1);
  });

  test('rota protegida no celular leva ao login em vez de quebrar', async ({ page }) => {
    await page.goto('/orders');
    await expectRedirectToAuth(page);
    await expect(page.getByRole('heading', { name: 'Lalamove Intelligence' })).toBeVisible();
  });
});
