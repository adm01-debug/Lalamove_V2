import { test } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';
import { aplicarTela, TELAS_DE_REFERENCIA } from './helpers/viewports';

test(`sonda desktop`, async ({ page }) => {
  await aplicarTela(page, TELAS_DE_REFERENCIA[0]);
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' }));
  await page.addInitScript(() => window.localStorage.setItem('lalamove-guardian-theme', 'light'));
  const abriu = await abrirFluxo(page, '/orders');
  exigirAcesso(abriu);
  await page.locator('header [data-titulo-da-rota]').waitFor();
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => {
    const hdr = document.querySelector('header') as HTMLElement;
    const row = hdr.children[1] as HTMLElement;
    const h1 = hdr.querySelector('h1') as HTMLElement;
    const p = hdr.querySelector('p') as HTMLElement;
    const box = (e: Element) => { const b = e.getBoundingClientRect(); return `${Math.round(b.x)}+${Math.round(b.width)}x${Math.round(b.height)}`; };
    return [
      `header=${box(hdr)}`,
      ...Array.from(row.children).map((c, i) => `#${i} ${c.tagName}.${c.className.slice(0, 40)}=${box(c)}`),
      `h1=${box(h1)} p=${box(p)} bloco=${box(h1.parentElement!)} caixa=${box(h1.parentElement!.parentElement!)}`,
      'INNER#4: ' + Array.from(row.children[4].children).map((c, i) => `#${i}:${c.tagName}.${(c.className||'').toString().slice(0,30)}:${box(c)}:${(c.textContent||'').replace(/\s+/g,' ').slice(0,50)}`).join(' | '),
    ].join('\n');
  });
  console.log('PROBE\n' + r);
});
