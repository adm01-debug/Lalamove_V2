import { test, expect } from '@playwright/test';
import { abrirFluxo } from './helpers/fluxo';

const P = {
  id: 'LAL-VOLTAR-0001', status: 'ON_GOING',
  driver: { name: 'Motorista Fixture', phone: '(11) 90000-0000' },
  vehicle_type: 'MOTORCYCLE', total_cost: 42.5, currency: 'BRL', tags: [],
  share_link: null, created_at: '2026-12-10T09:00:00.000Z', updated_at: '2026-12-10T09:10:00.000Z',
};

test('dbg3', async ({ page }) => {
  const t0 = Date.now();
  page.on('request', (r) => console.log('REQ', Date.now()-t0, r.method(), r.url().slice(60, 200)));
  const ok = await abrirFluxo(page, '/orders?status=ALL', { lalamove_orders: [P] });
  console.log('ABRIU ms=', Date.now()-t0);
  await expect(page.getByRole('button', { name: /Ver Detalhes|Detalhes/i }).first()).toHaveCount(1, { timeout: 60_000 });
  console.log('BOTAO OK ms=', Date.now()-t0);
});
