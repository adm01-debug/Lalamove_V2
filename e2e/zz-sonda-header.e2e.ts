import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';
import { aplicarTela, TELAS_DE_REFERENCIA } from './helpers/viewports';

test.use({ viewport: { width: 1280, height: 900 } });

function superficieDeNavegacao(page: Page) {
  return page.viewportSize()!.width < 768
    ? page.locator('nav[aria-label="Navegação inferior"]')
    : page.locator('aside[aria-label="Menu lateral de navegação"]');
}

for (const tela of TELAS_DE_REFERENCIA) {
  for (const tema of ['light', 'dark'] as const) {
    test(`sonda ${tela.nome} ${tema}`, async ({ page }) => {
      await aplicarTela(page, tela);
      await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
      await page.addInitScript((v) => window.localStorage.setItem('lalamove-guardian-theme', v), tema);
      const abriu = await abrirFluxo(page, '/orders');
      exigirAcesso(abriu);
      const cabecalho = page.locator('header').first();
      const navegacao = superficieDeNavegacao(page);
      await expect(cabecalho.locator('[data-titulo-da-rota]')).toHaveText('Pedidos', { timeout: 30_000 });
      await expect(navegacao).toBeVisible();
      await page.waitForTimeout(1500);
      const box = await cabecalho.boundingBox();
      const h1 = await cabecalho.locator('h1').first().boundingBox();
      await expect(cabecalho).toHaveScreenshot(`header-${tela.nome}-${tema}.png`, {
        maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide',
        mask: [page.locator('[data-badge]'), page.locator('[data-testid="indicador-dados-atualizando"]')],
        timeout: 15_000,
      });
      await expect(navegacao).toHaveScreenshot(`nav-${tela.nome}-${tema}.png`, {
        maxDiffPixelRatio: 0.002, animations: 'disabled', caret: 'hide',
        mask: [page.locator('[data-badge]')], timeout: 15_000,
      });
      console.log(`PROBE ${tela.nome} ${tema} header=${JSON.stringify(box)} h1=${JSON.stringify(h1)}`);
    });
  }
}
