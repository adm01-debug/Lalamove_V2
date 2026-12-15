import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

test('DIAG tema instancias', async ({ page }) => {
  await page.addInitScript(() => {
    (window as any).__st = [];
    const orig = Storage.prototype.setItem;
    let n = 0;
    Storage.prototype.setItem = function (k: string, v: string) {
      if (k === 'lalamove-guardian-theme') {
        const e = new Error();
        (window as any).__st.push({ v, t: Math.round(performance.now()), stack: (e.stack || '').split('\n').slice(1, 4).join(' | ') });
      }
      return orig.call(this, k, v);
    };
  });
  const abriu = await abrirFluxo(page, '/');
  exigirAcesso(abriu);
  await page.getByRole('button', { name: 'Alterar tema' }).click();
  await page.getByRole('menuitem', { name: 'Escuro' }).click();
  await expect(page.locator('html')).toHaveClass(/dark/, { timeout: 10_000 });
  await page.waitForTimeout(200);
  await page.getByRole('button', { name: 'Alterar tema' }).click();
  await page.getByRole('menuitem', { name: 'Claro' }).click();
  await page.waitForTimeout(2500);
  const st = await page.evaluate(() => (window as any).__st as Array<{v:string,t:number,stack:string}>);
  const visto = new Set<string>();
  let seq = '';
  for (const s of st) {
    if (seq.endsWith(s.v[0])) continue;
    seq += s.v[0];
  }
  console.log('[diag] sequencia=' + seq);
  console.log('[diag] final=' + (st.length ? st[st.length-1].v : 'vazio'));
  for (const s of st.filter((x) => x.t > 2500).slice(0, 3)) console.log('[diag] stack ' + s.stack);
});
