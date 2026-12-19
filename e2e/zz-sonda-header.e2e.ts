import { test, type Page } from '@playwright/test';
import { writeFileSync } from 'node:fs';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';
import { aplicarTela, TELAS_DE_REFERENCIA } from './helpers/viewports';

const SELETOR_BARRA = '[role="progressbar"][aria-label="Carregando a tela"]';
async function estavel(page: Page) {
  const barra = page.locator(SELETOR_BARRA);
  const limite = Date.now() + 15000;
  let ausenteDesde = Date.now();
  while (Date.now() < limite) {
    if ((await barra.count()) > 0) ausenteDesde = Date.now();
    else if (Date.now() - ausenteDesde >= 500) return;
    await page.waitForTimeout(50);
  }
}

test(`sonda desktop`, async ({ page }) => {
  await aplicarTela(page, TELAS_DE_REFERENCIA[0]);
  await page.addInitScript(() => window.localStorage.setItem('lalamove-guardian-theme', 'light'));
  const abriu = await abrirFluxo(page, '/orders');
  exigirAcesso(abriu);
  await page.locator('header [data-titulo-da-rota]').waitFor();
  await estavel(page);
  const med = async (rot: string) => {
    const r = await page.evaluate(() => {
      const h = document.querySelector('header') as HTMLElement;
      return `header=${Math.round(h.getBoundingClientRect().height)} bodyW=${document.body.getBoundingClientRect().width} innerW=${window.innerWidth}`;
    });
    console.log(`PROBE ${rot} ${r}`);
  };
  await med('antes');
  // salva o HTML completo da pagina para servir estaticamente
  const html = await page.evaluate(() => document.documentElement.outerHTML.replace(/<script[\s\S]*?<\/script>/g, ''));
  writeFileSync('/tmp/pagina-real.html', html);
  // 1. remove todas as classes de animacao
  await page.evaluate(() => {
    document.querySelectorAll('[class*="animate-"]').forEach((el) => { el.className = el.className.replace(/\banimate-[\w-]+/g, ''); });
  });
  await page.waitForTimeout(300);
  await med('sem-animacoes');
  // 2. forcar reflow: width
  await page.evaluate(() => { document.body.style.width = (document.body.clientWidth - 1) + 'px'; });
  await page.waitForTimeout(300);
  await med('reflow');
  // 3. zoom in e out (como o usuario faz)
  await page.evaluate(() => { (document.documentElement.style as any).zoom = '0.5'; });
  await page.waitForTimeout(300); await med('zoom50');
  await page.evaluate(() => { (document.documentElement.style as any).zoom = '1'; });
  await page.waitForTimeout(300); await med('zoom100');
});
