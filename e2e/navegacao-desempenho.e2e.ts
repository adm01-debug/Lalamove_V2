import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Item 632 (UX-078): metrica de duracao de navegacao.
 *
 * Mede o tempo entre o clique no item do menu lateral e o <h1> da rota nova
 * mostrar o titulo certo, nas 5 rotas mais usadas. Reprova acima de 1200 ms.
 * Cada rota e aberta uma vez antes para o chunk ja estar compilado/carregado:
 * o que se mede e a troca de tela, nao o primeiro carregamento a frio.
 */

test.describe.configure({ timeout: 120_000 });

const LIMITE_MS = 1200;

const ROTAS_MEDIDAS: readonly { rota: string; titulo: string }[] = [
  { rota: '/orders', titulo: 'Pedidos' },
  { rota: '/approvals', titulo: 'Aprovações' },
  { rota: '/alerts', titulo: 'Alertas' },
  { rota: '/drivers', titulo: 'Motoristas' },
  { rota: '/metrics', titulo: 'Métricas' },
];

async function abrirParaAquecer(page: Page, rota: string) {
  const abriu = await abrirFluxo(page, rota);
  exigirAcesso(abriu);
  await expect(page.locator('[data-titulo-da-rota]')).toBeVisible({ timeout: 30_000 });
}

async function medirTrocaDeTela(page: Page, rota: string, titulo: string): Promise<number> {
  await expect(page.locator('#primary-nav')).toBeVisible({ timeout: 30_000 });
  const link = page.locator(`nav#primary-nav a[href="${rota}"]`);
  // Categoria recolhida esconde o item: abre antes de medir (o clique na
  // categoria nao navega, so expande).
  if ((await link.count()) === 0) {
    for (const gatilho of await page.locator('nav#primary-nav button[aria-expanded]').all()) {
      if ((await gatilho.getAttribute('aria-expanded')) === 'false') await gatilho.click();
    }
  }
  await expect(link).toBeVisible();
  const inicio = await page.evaluate(() => performance.now());
  await link.click();
  await page.waitForFunction(
    ({ esperada, alvo }) => {
      const h1 = document.querySelector('h1[data-titulo-da-rota]');
      return location.pathname === alvo && h1?.textContent?.trim() === esperada;
    },
    { esperada: titulo, alvo: rota },
    { timeout: 10_000 },
  );
  const fim = await page.evaluate(() => performance.now());
  return fim - inicio;
}

test.describe('duracao da troca de tela (clique no menu -> h1 da rota)', () => {
  test('as 5 rotas mais usadas abrem em ate 1200 ms — build de dev com chunk aquecido', async ({ page }) => {
    const medidas: { rota: string; ms: number }[] = [];
    for (const { rota, titulo } of ROTAS_MEDIDAS) {
      await abrirParaAquecer(page, rota);
      await abrirParaAquecer(page, '/');
      const ms = await medirTrocaDeTela(page, rota, titulo);
      medidas.push({ rota, ms: Math.round(ms) });
    }
    const tabela = medidas.map((m) => `${m.rota}: ${m.ms} ms`).join(' | ');
    test.info().annotations.push({ type: 'duracao-navegacao', description: tabela });
      console.log(`Duracao de navegacao (limite ${LIMITE_MS} ms): ${tabela}`);
    const acima = medidas.filter((m) => m.ms > LIMITE_MS);
    expect(acima, `rotas acima de ${LIMITE_MS} ms: ${JSON.stringify(acima)}`).toEqual([]);
  });
});
