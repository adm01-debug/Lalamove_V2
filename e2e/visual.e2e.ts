import { test, expect, type Page } from '@playwright/test';
import { estadoSeExistir } from './helpers/papeis';

/**
 * Etapa 188: regressao visual das telas de entrada e das telas de trabalho.
 *
 * Os quadros sao gerados no mesmo ambiente do CI (Ubuntu + chromium do
 * Playwright), com fonte, escala e `deviceScaleFactor` fixos: um print tirado no
 * Windows nao serve como referencia.
 *
 * Tolerancia 0.2 % do plano, animacoes desligadas e caret escondido para o
 * quadro nao depender do momento em que o print foi tirado.
 */
const TOLERANCIA = { maxDiffPixelRatio: 0.002 };

/** Espera as fontes da pagina estarem prontas: sem isso o quadro muda de largura. */
async function esperarFontes(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

async function prepararTema(page: Page, tema: 'light' | 'dark') {
  await page.addInitScript((valor) => {
    window.localStorage.setItem('lalamove-guardian-theme', valor);
  }, tema);
}

test.describe('Regressao visual — tela de login', () => {
  for (const tema of ['light', 'dark'] as const) {
    test(`login no desktop (${tema})`, async ({ page }) => {
      await prepararTema(page, tema);
      await page.goto('/auth');
      await expect(page.getByRole('heading', { name: 'Lalamove Intelligence' })).toBeVisible();
      await esperarFontes(page);
      await expect(page).toHaveScreenshot(`login-desktop-${tema}.png`, {
        ...TOLERANCIA,
        animations: 'disabled',
        caret: 'hide',
      });
    });

    test(`login no celular (${tema})`, async ({ page }) => {
      await prepararTema(page, tema);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/auth');
      await expect(page.getByRole('heading', { name: 'Lalamove Intelligence' })).toBeVisible();
      await esperarFontes(page);
      await expect(page).toHaveScreenshot(`login-mobile-${tema}.png`, {
        ...TOLERANCIA,
        animations: 'disabled',
        caret: 'hide',
      });
    });
  }
});

/**
 * Telas internas dependem de sessao. Sem `e2e/.auth/<papel>.json` o teste se
 * declara pulado, igual ao resto da suite autenticada — nunca falha por falta de
 * credencial.
 */
const estadoAdmin = estadoSeExistir('admin');
const motivoSemSessao = 'Sem sessao admin (E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD nao geraram e2e/.auth/admin.json).';

test.describe('Regressao visual — telas de trabalho', () => {
  test.use({ storageState: estadoAdmin });

  for (const rota of ['/dashboard', '/orders'] as const) {
    test(`${rota} no desktop (light)`, async ({ page }) => {
      test.skip(!estadoAdmin, motivoSemSessao);
      await prepararTema(page, 'light');
      await page.goto(rota);
      await expect(page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible({ timeout: 20_000 });
      await esperarFontes(page);
      await expect(page).toHaveScreenshot(`${rota.replace('/', '')}-desktop-light.png`, {
        ...TOLERANCIA,
        animations: 'disabled',
        caret: 'hide',
        fullPage: false,
      });
    });
  }
});
