import { test, expect } from '@playwright/test';
import { abrirFluxo } from './helpers/fluxo';

const P = {
  id: 'LAL-VOLTAR-0001', status: 'ON_GOING',
  driver: { name: 'Motorista Fixture', phone: '(11) 90000-0000' },
  vehicle_type: 'MOTORCYCLE', total_cost: 42.5, currency: 'BRL', tags: [],
  share_link: null, created_at: '2026-12-10T09:00:00.000Z', updated_at: '2026-12-10T09:10:00.000Z',
};

test('dbg2', async ({ page }) => {
  const t0 = Date.now();
  await abrirFluxo(page, '/orders?status=ALL', { lalamove_orders: [P] });
  await page.waitForTimeout(4000);
  const btns = await page.getByRole('button').allInnerTexts();
  console.log('BOTOES', JSON.stringify(btns));
  const txt = await page.locator('body').innerText();
  console.log('TEXTO', JSON.stringify(txt.slice(0, 600)));
  expect(1).toBe(1);
});
