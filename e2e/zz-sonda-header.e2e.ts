import { test } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';
import { aplicarTela, TELAS_DE_REFERENCIA } from './helpers/viewports';

test(`sonda tablet titulo`, async ({ page }) => {
  await aplicarTela(page, TELAS_DE_REFERENCIA[1]);
  await page.addInitScript(() => window.localStorage.setItem('lalamove-guardian-theme', 'light'));
  const abriu = await abrirFluxo(page, '/orders');
  exigirAcesso(abriu);
  await page.locator('header [data-titulo-da-rota]').waitFor();
  await page.waitForTimeout(1200);
  const r = await page.evaluate(() => {
    const hdr = document.querySelector('header') as HTMLElement;
    const h1 = hdr.querySelector('h1') as HTMLElement;
    const p = hdr.querySelector('p') as HTMLElement;
    const b = (e: Element) => { const r = e.getBoundingClientRect(); return `${Math.round(r.width)}x${Math.round(r.height)}y${Math.round(r.top)}`; };
    return `hdrH=${hdr.getBoundingClientRect().height} bloco=${b(h1.parentElement!)} h1=${b(h1)} p=${b(p)} subtitle="${p.textContent}" h1="${h1.textContent}" scroll=${h1.scrollWidth}/${h1.clientWidth}`;
  });
  console.log('PROBE-TABLET ' + r);
});
