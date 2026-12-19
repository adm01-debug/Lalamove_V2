import { test } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

const MEDIR = () => {
  const hdr = document.querySelector('header') as HTMLElement;
  const h1 = hdr.querySelector('h1') as HTMLElement;
  const row = hdr.children[1] as HTMLElement;
  const ultimo = row.lastElementChild as HTMLElement;
  const bb = (el: HTMLElement) => { const b = el.getBoundingClientRect(); return `${Math.round(b.width)}x${Math.round(b.height)}`; };
  const lang = row.children[3] as HTMLElement;
  const compact = row.children[2] as HTMLElement;
  const visivel = (el: HTMLElement) => el.getBoundingClientRect().width > 0;
  return `hdrH=${Math.round(hdr.getBoundingClientRect().height)} h1=${bb(h1)} bloco=${bb(h1.parentElement as HTMLElement)} lang=${visivel(lang) ? 'completo ' + bb(lang) : visivel(compact) ? 'compacto ' + bb(compact) : 'nenhum'} right=${bb(ultimo)} lastRight=${Math.round(ultimo.getBoundingClientRect().right)} vw=${window.innerWidth}`;
};

test(`sonda viewports`, async ({ page }) => {
  await page.addInitScript(() => window.localStorage.setItem('lalamove-guardian-theme', 'light'));
  const abriu = await abrirFluxo(page, '/orders');
  exigirAcesso(abriu);
  await page.locator('header [data-titulo-da-rota]').waitFor();
  await page.waitForTimeout(1200);
  for (const w of [820, 1024, 1280, 1400, 1536, 1600, 1700, 1800, 1920]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.waitForTimeout(300);
    console.log(`PROBE vw=${w} ${await page.evaluate(MEDIR)}`);
  }
  for (const w of [820, 1280, 1600]) {
    await page.setViewportSize({ width: w, height: 900 });
    await page.addStyleTag({ content: 'html{font-size:32px}' });
    await page.waitForTimeout(300);
    console.log(`PROBE-ZOOM vw=${w} ${await page.evaluate(MEDIR)}`);
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await page.waitForTimeout(200);
  }
});
