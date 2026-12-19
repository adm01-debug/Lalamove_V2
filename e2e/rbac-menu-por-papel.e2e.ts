import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso, type PapelSintetico } from './helpers/fluxo';

/**
 * Etapa 186 do plano de navegacao (UX-186): RBAC x navegacao por papel.
 *
 * Cada papel abre o app com o menu recortado pela mesma regra do Sidebar
 * (`buildVisibleCategories` sobre `user_roles`) e percorre todos os links que
 * enxerga no menu lateral. Se um item visivel levar a `/unauthorized`, o papel
 * esta vendo uma tela que o proprio sistema recusa — o desalinhamento menu x
 * rota (N12/A23) que este teste trava.
 */

interface CasoPapel {
  papel: PapelSintetico;
  /** Item que este papel NAO pode enxergar no menu (prova o recorte por papel). */
  naoVe?: string;
  /** Item que precisa existir no menu para provar que o papel foi aplicado. */
  ve: string;
}

const CASOS: CasoPapel[] = [
  { papel: 'viewer', naoVe: '/orders', ve: '/' },
  { papel: 'operator', naoVe: '/approvals', ve: '/orders' },
  { papel: 'manager', naoVe: '/roles', ve: '/approvals' },
  { papel: 'admin', ve: '/roles' },
];

async function expandirCategorias(page: Page) {
  const nav = page.locator('#primary-nav');
  await expect(nav).toBeVisible({ timeout: 30_000 });
  // Categorias fechadas escondem links do mesmo jeito (CollapsibleContent):
  // abrir todas entrega exatamente o menu que o papel pode acessar.
  for (let tentativa = 0; tentativa < 20; tentativa += 1) {
    const fechados = nav.locator('button[aria-expanded="false"]');
    if ((await fechados.count()) === 0) break;
    await fechados.first().click();
  }
  return nav;
}

test.describe('RBAC x navegacao por papel (etapa 186)', () => {
  // O menu do admin tem dezenas de itens: cada link espera o chunk lazy montar.
  test.describe.configure({ timeout: 240_000 });

  for (const caso of CASOS) {
    test(`${caso.papel}: nenhum item do menu visivel leva a /unauthorized`, async ({ page }) => {
      const abriu = await abrirFluxo(page, '/', {}, caso.papel);
      exigirAcesso(abriu);

      const nav = await expandirCategorias(page);

      if (caso.naoVe) {
        await expect(
          nav.locator(`a[href="${caso.naoVe}"]`),
          `${caso.papel} nao deveria ver ${caso.naoVe} no menu`,
        ).toHaveCount(0);
      }
      await expect(
        nav.locator(`a[href="${caso.ve}"]`),
        `${caso.papel} deveria ver ${caso.ve} no menu`,
      ).toHaveCount(1);

      const hrefs = await nav.locator('a[href^="/"]').evaluateAll((links) =>
        Array.from(new Set(links.map((link) => link.getAttribute('href') ?? ''))).filter(Boolean),
      );
      expect(hrefs.length, `menu vazio para ${caso.papel}`).toBeGreaterThan(0);

      for (const href of hrefs) {
        const esperado = new URL(href, page.url()).pathname;
        await nav.locator(`a[href="${href}"]`).click();
        const navegou = await page
          .waitForURL((url) => url.pathname === esperado, { timeout: 15_000 })
          .then(() => true)
          .catch(() => false);

        // O aviso de descarte so pode aparecer se houver edicao de verdade; o
        // roteiro nao mexe em nenhum campo, entao ele denuncia tela que se
        // declara suja so por abrir.
        const aviso = page.getByRole('alertdialog', { name: 'Sair desta tela?' });
        if (await aviso.isVisible().catch(() => false)) {
          throw new Error(`${caso.papel}: ${href} pediu "Sair desta tela?" sem nenhuma edicao`);
        }
        expect(navegou, `${caso.papel} nao navegou para ${href}`).toBe(true);

        // Espera a rota terminar de montar: o skeleton de rota (aria-busy) some
        // quando o chunk lazy resolve.
        await expect(
          page.locator('main [aria-busy="true"]'),
          `rota ${href} nao terminou de montar para ${caso.papel}`,
        ).toHaveCount(0, { timeout: 30_000 });
        await expect(page).not.toHaveURL(/\/unauthorized/);
        expect(new URL(page.url()).pathname, `${caso.papel} -> ${href}`).toBe(esperado);
        await expect(
          page.locator('h1[data-titulo-da-rota]'),
          `cabecalho da rota ${href} ausente para ${caso.papel}`,
        ).toBeVisible();
        await expect(page.locator('#primary-nav')).toBeVisible();
      }
    });
  }
});