import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';
import { VIEWPORT_TABLET } from './helpers/viewports';

/**
 * Shell no tablet (etapa 185, item 676).
 *
 * O projeto `Tablet` do `playwright.config.ts` roda so este spec em 820×1180,
 * a faixa 768–1023 onde `hidden md:block` (menu lateral) e `md:hidden` (gaveta,
 * barra inferior, botao de menu) trocam de lado. A decisao 2.4 do plano de
 * navegacao pede, nessa faixa: menu lateral recolhido (icones), trilha compacta
 * (pai + atual), Voltar no cabecalho e nada sobreposto.
 *
 * O spec garante que o tablet usa o lado desktop do shell sem herdar os restos
 * do mobile, sem sobrepor o conteudo e sem rolagem horizontal nas 5 rotas
 * principais.
 */
test.describe.configure({ timeout: 60_000 });

interface RotaTablet {
  rota: string;
  titulo: string;
  pai?: { rota: string; titulo: string };
}

const ROTAS: readonly RotaTablet[] = [
  { rota: '/orders', titulo: 'Pedidos' },
  { rota: '/drivers', titulo: 'Motoristas' },
  { rota: '/alerts', titulo: 'Alertas' },
  {
    rota: '/reports/advanced',
    titulo: 'Relatórios Avançados',
    pai: { rota: '/reports', titulo: 'Relatórios' },
  },
  {
    rota: '/alert-configurations',
    titulo: 'Configurações de Alertas',
    pai: { rota: '/alerts', titulo: 'Alertas' },
  },
];

function menuLateral(page: Page) {
  return page.locator('aside[aria-label="Menu lateral de navegação"]');
}

function cabecalho(page: Page) {
  return page.locator('header').first();
}

test('o projeto Tablet roda em 820×1180', async ({ page }, testInfo) => {
  expect(testInfo.project.name).toBe('Tablet');
  expect(page.viewportSize()).toEqual(VIEWPORT_TABLET);
});

for (const rota of ROTAS) {
  test(`${rota.rota} — menu lateral recolhido, trilha compacta e sem sobreposicao`, async ({ page }) => {
    const abriu = await abrirFluxo(page, rota.rota);
    exigirAcesso(abriu);

    const titulo = cabecalho(page).locator('[data-titulo-da-rota]');
    await expect(titulo).toHaveText(rota.titulo, { timeout: 30_000 });

    // Faixa tablet: o menu lateral aparece (recolhido, so icones) e os restos
    // do mobile somem.
    const lateral = menuLateral(page);
    await expect(lateral).toBeVisible();
    await expect(lateral).toHaveClass(/w-20/);
    await expect(page.getByRole('button', { name: 'Expandir menu lateral' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Recolher menu lateral' })).toHaveCount(0);
    await expect(page.getByRole('navigation', { name: 'Navegação inferior' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Abrir menu', exact: true })).toBeHidden();

    // Layout: menu (80px) e cabecalho lado a lado, dentro da largura e sem transbordo.
    const caixaLateral = await lateral.boundingBox();
    const caixaCabecalho = await cabecalho(page).boundingBox();
    expect(caixaLateral).not.toBeNull();
    expect(caixaCabecalho).not.toBeNull();
    expect(caixaLateral!.x).toBeGreaterThanOrEqual(0);
    expect(caixaLateral!.width).toBeLessThanOrEqual(81);
    expect(caixaLateral!.x + caixaLateral!.width).toBeLessThanOrEqual(VIEWPORT_TABLET.width);
    expect(caixaCabecalho!.x).toBeGreaterThanOrEqual(
      caixaLateral!.x + caixaLateral!.width - 1,
    );
    expect(caixaCabecalho!.x + caixaCabecalho!.width).toBeLessThanOrEqual(VIEWPORT_TABLET.width);
    const rolagem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(rolagem).toBeLessThanOrEqual(1);

    // Trilha compacta e Voltar no cabecalho: so rotas com pai tem os dois
    // (rota raiz nao mostra Voltar nem trilha, por desenho do route-config).
    // No tablet a trilha compacta mostra so o pai + a tela atual — sem "Home"
    // e sem os atalhos (favoritos/recentes/acoes rapidas).
    const trilha = cabecalho(page).locator('nav[aria-label="Navegação estrutural"]').first();
    const voltar = cabecalho(page).getByRole('link', { name: /^Voltar para/ });
    if (rota.pai) {
      await expect(trilha).toBeVisible();
      await expect(trilha.locator('[aria-current="page"]')).toHaveText(rota.titulo);
      const linkPai = trilha.getByRole('link', { name: rota.pai.titulo });
      await expect(linkPai).toBeVisible();
      await expect(linkPai).toHaveAttribute('href', rota.pai.rota);
      await expect(trilha.getByText('Home', { exact: true })).toHaveCount(0);
      await expect(trilha.locator('ol')).toHaveCount(0);
      await expect(voltar).toBeVisible();
      await expect(voltar).toHaveAttribute('aria-label', `Voltar para ${rota.pai.titulo}`);
    } else {
      await expect(trilha).toHaveCount(0);
      await expect(voltar).toHaveCount(0);
    }
  });
}

test('no tablet o menu recolhido expande pelo botao e volta a recolher', async ({ page }) => {
  const abriu = await abrirFluxo(page, '/orders');
  exigirAcesso(abriu);
  await expect(cabecalho(page).locator('[data-titulo-da-rota]')).toHaveText('Pedidos', {
    timeout: 30_000,
  });

  const lateral = menuLateral(page);
  const expandir = page.getByRole('button', { name: 'Expandir menu lateral' });
  await expect(expandir).toBeVisible();
  await expandir.click();
  await expect(lateral).toHaveClass(/w-64/);
  await expect(page.getByRole('button', { name: 'Recolher menu lateral' })).toBeVisible();
  await expect(lateral.getByText('Lalamove', { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem('lalamove:menu:preferencia-tablet'))).toBe('0');

  await page.getByRole('button', { name: 'Recolher menu lateral' }).click();
  await expect(lateral).toHaveClass(/w-20/);
  expect(await page.evaluate(() => localStorage.getItem('lalamove:menu:preferencia-tablet'))).toBe('1');
});

test('no tablet o Voltar do cabecalho sobe para a tela pai', async ({ page }) => {
  const abriu = await abrirFluxo(page, '/reports/advanced');
  exigirAcesso(abriu);
  await expect(cabecalho(page).locator('[data-titulo-da-rota]')).toHaveText('Relatórios Avançados', {
    timeout: 30_000,
  });

  const voltar = cabecalho(page).getByRole('link', { name: /^Voltar para/ }).first();
  await expect(voltar).toBeVisible({ timeout: 30_000 });
  await voltar.click();

  await expect(page).toHaveURL(/\/reports$/);
  await expect(cabecalho(page).locator('[data-titulo-da-rota]')).toHaveText('Relatórios', {
    timeout: 30_000,
  });
});
