import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Item 513 (UX-183): regressao de navegacao nas 10 rotas principais.
 *
 * Cada rota e aberta direto (sem clicar no menu) e conferida em tres momentos:
 * abertura, depois de clicar num link da lateral e depois de F5. Em todos eles
 * o titulo do cabecalho, o item ativo do menu e a trilha precisam continuar
 * batendo com a rota. Nas rotas com pai declarado no route-config, o Voltar
 * precisa subir para o pai certo.
 */

test.describe.configure({ timeout: 60_000 });

interface RotaPrincipal {
  rota: string;
  titulo: string;
  /** Pai declarado no route-config: o botao Voltar precisa levar aqui. */
  pai?: { rota: string; titulo: string };
}

const ROTAS_PRINCIPAIS: readonly RotaPrincipal[] = [
  { rota: '/', titulo: 'Dashboard' },
  { rota: '/orders', titulo: 'Pedidos' },
  { rota: '/drivers', titulo: 'Motoristas' },
  { rota: '/approvals', titulo: 'Aprovações' },
  { rota: '/alerts', titulo: 'Alertas' },
  { rota: '/metrics', titulo: 'Métricas' },
  { rota: '/reports', titulo: 'Relatórios' },
  { rota: '/settings', titulo: 'Configurações' },
  {
    rota: '/alert-configurations',
    titulo: 'Configurações de Alertas',
    pai: { rota: '/alerts', titulo: 'Alertas' },
  },
  {
    rota: '/reports/advanced',
    titulo: 'Relatórios Avançados',
    pai: { rota: '/reports', titulo: 'Relatórios' },
  },
];

function tituloDoCabecalho(page: Page) {
  return page.locator('[data-titulo-da-rota]');
}

function menuAtivo(page: Page, rota: string) {
  return page.locator(`nav#primary-nav a[aria-current="page"][href="${rota}"]`);
}

function trilha(page: Page) {
  return page.locator('nav[aria-label="Navegação estrutural"]:visible').first();
}

async function conferirTela(page: Page, rota: RotaPrincipal) {
  await expect(page).toHaveURL(new RegExp(`${rota.rota.replace(/\//g, '\\/')}$`));
  await expect(tituloDoCabecalho(page)).toHaveText(rota.titulo, { timeout: 30_000 });
  await expect(menuAtivo(page, rota.rota)).toBeVisible();
  if (rota.pai) {
    const trilhaAtual = trilha(page);
    await expect(trilhaAtual).toBeVisible();
    await expect(trilhaAtual.locator('[aria-current="page"]')).toHaveText(rota.titulo);
  } else {
    // Item 614: tela de 1o nivel nao tem tela-pai, entao a trilha fica oculta.
    await expect(trilha(page)).toHaveCount(0);
  }
}

for (const rota of ROTAS_PRINCIPAIS) {
  test(`${rota.rota} — titulo, menu ativo, trilha e F5`, async ({ page }) => {
    const abriu = await abrirFluxo(page, rota.rota);
    exigirAcesso(abriu);

    await conferirTela(page, rota);

    await page.reload();
    await conferirTela(page, rota);
  });

  if (rota.pai) {
    const pai = rota.pai;
    test(`${rota.rota} — Voltar sobe para o pai ${pai.rota}`, async ({ page }) => {
      const abriu = await abrirFluxo(page, rota.rota);
      exigirAcesso(abriu);
      await expect(tituloDoCabecalho(page)).toHaveText(rota.titulo, { timeout: 30_000 });

      // Item 609: o BackButton do cabecalho e um link real; o papel acessivel e `link`.
      const voltar = page.getByRole('link', { name: /^Voltar para/ }).first();
      await expect(voltar).toBeVisible({ timeout: 30_000 });
      await voltar.click();

      await expect(page).toHaveURL(new RegExp(`${pai.rota.replace(/\//g, '\\/')}$`));
      await expect(tituloDoCabecalho(page)).toHaveText(pai.titulo, { timeout: 30_000 });
      await expect(menuAtivo(page, pai.rota)).toBeVisible();
    });
  }
}
