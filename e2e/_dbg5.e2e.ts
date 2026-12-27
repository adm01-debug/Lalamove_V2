import { test, expect } from '@playwright/test';

test('dbg5 login', async ({ page }) => {
  const t0 = Date.now();
  try { await page.goto('/auth', { waitUntil: 'commit' }); } catch { }
  console.log('COMMIT ms=', Date.now()-t0);
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(2500);
    const btns = await page.getByRole('button').allInnerTexts().catch(() => []);
    console.log('T', Date.now()-t0, 'URL', page.url(), 'BTNS', JSON.stringify(btns).slice(0, 200));
    if (btns.length) break;
  }
});
