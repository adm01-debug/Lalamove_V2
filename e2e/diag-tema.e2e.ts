import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

test('DIAG stack do retorno', async ({ page }) => {
  await page.addInitScript(() => {
    const orig = Storage.prototype.setItem;
    (window as any).__log = [];
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'lalamove-guardian-theme') {
        const e = new Error();
        (window as any).__log.push({ t: Math.round(performance.now()), v, s: (e.stack || '').split('\n').slice(2, 7).join(' << ') });
      }
      return orig.call(this, k, v);
    };
  });
  const abriu = await abrirFluxo(page, '/');
  exigirAcesso(abriu);
  await page.getByRole('button', { name: 'Alterar tema' }).click();
  await page.getByRole('menuitem', { name: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/, { timeout: 10_000 });
  await page.getByRole('button', { name: 'Alterar tema' }).click();
  await page.getByRole('menuitem', { name: 'Claro' }).click();
  await expect(page.locator('html')).not.toHaveClass(/dark/, { timeout: 10_000 });
  await page.waitForTimeout(1500);
  const log = await page.evaluate(() => (window as any).__log as Array<{t:number;v:string;s:string}>);
  const iLight = log.findIndex((x) => x.v === 'light');
  console.log('[diag] primeiro light em ' + (iLight >= 0 ? log[iLight].t : 'nunca'));
  if (iLight >= 0) {
    const depois = log.slice(iLight + 1).filter((x) => x.v === 'dark');
    console.log('[diag] escritas dark depois do light: ' + depois.length);
    if (depois.length) console.log('[diag] STACK: ' + depois[0].s);
  }
});
