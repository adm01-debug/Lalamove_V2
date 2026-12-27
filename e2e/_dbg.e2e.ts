import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

const P = {
  id: 'LAL-VOLTAR-0001', status: 'ON_GOING',
  driver: { name: 'Motorista Fixture', phone: '(11) 90000-0000' },
  vehicle_type: 'MOTORCYCLE', total_cost: 42.5, currency: 'BRL', tags: [],
  share_link: null, created_at: '2026-12-10T09:00:00.000Z', updated_at: '2026-12-10T09:10:00.000Z',
};

test('dbg', async ({ page }) => {
  page.on('request', (r) => { if (r.url().includes('/rest/')) console.log('REQ', r.method(), r.url(), JSON.stringify(r.headers()['accept'] || '')); });
  const abriu = await abrirFluxo(page, '/orders?status=ALL', { lalamove_orders: [P] });
  console.log('ACESSO', abriu);
  await page.waitForTimeout(6000);
  console.log('BOTOES', await page.getByRole('button').allInnerTexts());
  console.log('TEXTO', (await page.locator('body').innerText()).slice(0, 800));
  expect(abriu).not.toBeNull();
});
