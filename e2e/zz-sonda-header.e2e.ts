import { test } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';
import { aplicarTela, TELAS_DE_REFERENCIA } from './helpers/viewports';

const FIX = {
  h1: 'outline-none text-base md:text-xl font-bold text-foreground break-words leading-tight',
  p: 'text-xs md:text-sm text-muted-foreground break-words leading-tight hidden sm:block',
};

test(`sonda desktop`, async ({ page }) => {
  await aplicarTela(page, TELAS_DE_REFERENCIA[0]);
  await page.addInitScript(() => window.localStorage.setItem('lalamove-guardian-theme', 'light'));
  const abriu = await abrirFluxo(page, '/orders');
  exigirAcesso(abriu);
  await page.waitForTimeout(1500);
  await page.evaluate((f) => {
    const header = document.querySelector('header') as HTMLElement;
    const h1 = header.querySelector('h1') as HTMLElement;
    const p = header.querySelector('p') as HTMLElement;
    h1.className = f.h1; p.className = f.p;
  }, FIX);
  const medir = async (rotulo: string) => {
    const r = await page.evaluate(() => {
      const header = document.querySelector('header') as HTMLElement;
      const h1 = header.querySelector('h1') as HTMLElement;
      const b = h1.getBoundingClientRect();
      return { headerH: Math.round(header.getBoundingClientRect().height), h1: `${Math.round(b.width)}x${Math.round(b.height)}` };
    });
    console.log('PROBE ' + rotulo + ' ' + JSON.stringify(r));
  };
  await medir('normal');
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => { document.documentElement.style.zoom = '0.5'; });
  await page.waitForTimeout(600);
  await medir('zoom50');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForTimeout(400);
  await medir('reducedMotion');
  await page.evaluate(() => { document.documentElement.style.fontSize = '32px'; const s = document.createElement('style'); s.textContent = 'html{font-size:32px!important}'; document.head.appendChild(s); });
  await page.waitForTimeout(600);
  await medir('fonte32');
});
