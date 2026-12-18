import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Item 631 (UX-077): o que regride em silencio na troca de tela.
 *
 * 1. Voltar ao topo: abrir uma rota nova (PUSH) tem de zerar a rolagem do
 *    conteudo; o Voltar do navegador (POP) devolve a posicao da lista.
 * 2. Movimento reduzido: com `prefers-reduced-motion: reduce` emulado, a troca
 *    de rota nao abre View Transition (html sem `data-rota-animada`) nem chama
 *    `startViewTransition`; sem a preferencia, a transicao continua ativa.
 */

test.describe.configure({ timeout: 60_000 });

async function abrirRota(page: Page, rota: string) {
  const abriu = await abrirFluxo(page, rota);
  exigirAcesso(abriu);
  await expect(page).toHaveURL(new RegExp(`${rota.replace(/\//g, '\\/')}$`));
  const main = page.locator('#main-content');
  await expect(main).toBeVisible({ timeout: 30_000 });
  return main;
}

function botaoAlertas(page: Page) {
  return page.locator('nav[aria-label="Navegação inferior"] a[href="/alerts"]');
}

async function espiarViewTransition(page: Page) {
  await page.addInitScript(() => {
    const alvo = window as Window & { __vtCalls?: number };
    alvo.__vtCalls = 0;
    const original = document.startViewTransition?.bind(document);
    if (original) {
      document.startViewTransition = ((...args: Parameters<typeof original>) => {
        alvo.__vtCalls = (alvo.__vtCalls ?? 0) + 1;
        return original(...args);
      }) as typeof original;
    }
  });
}

test.describe('troca de tela zera e restaura a rolagem', () => {
  test.use({ viewport: { width: 390, height: 420 } });

  test('abrir rota nova sobe ao topo e Voltar devolve a posicao da lista', async ({ page }) => {
    const main = await abrirRota(page, '/settings');
    await expect(botaoAlertas(page)).toBeVisible();

    // A tela de configuracao e curta nesta altura de viewport: se ela nao
    // rolar, o teste nao tem o que provar (o caso de rolagem esta na barra
    // inferior e em /orders). Nao confundir com regressao.
    const rola = await main.evaluate((el) => el.scrollHeight - el.clientHeight > 400);
    test.skip(!rola, 'tela curta demais neste viewport para rolar 300px');

    await main.evaluate((el) => {
      el.scrollTop = 300;
      el.dispatchEvent(new Event('scroll'));
    });
    const aplicado = await main.evaluate((el) => el.scrollTop);
    expect(aplicado).toBeGreaterThan(100);

    await botaoAlertas(page).click();
    await expect(page).toHaveURL(/\/alerts$/);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Alertas', { timeout: 30_000 });
    await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBe(0);

    await page.goBack();
    await expect(page).toHaveURL(/\/settings$/);
    await expect.poll(() => main.evaluate((el) => el.scrollTop)).toBeGreaterThan(100);
  });
});

test.describe('movimento reduzido', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('com prefers-reduced-motion: reduce nao usa View Transition e navega igual', async ({ page }) => {
    await espiarViewTransition(page);
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await abrirRota(page, '/settings');

    await botaoAlertas(page).click();
    await expect(page).toHaveURL(/\/alerts$/);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Alertas', { timeout: 30_000 });

    expect(await page.evaluate(() => (window as Window & { __vtCalls?: number }).__vtCalls)).toBe(0);
    expect(await page.evaluate(() => document.documentElement.dataset.rotaAnimada ?? null)).toBeNull();
  });

  test('sem a preferencia, o mesmo clique continua usando a transicao de rota', async ({ page }) => {
    await espiarViewTransition(page);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await abrirRota(page, '/settings');

    await botaoAlertas(page).click();
    await expect(page).toHaveURL(/\/alerts$/);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Alertas', { timeout: 30_000 });

    const suporta = await page.evaluate(() => typeof document.startViewTransition === 'function');
    test.skip(!suporta, 'navegador sem View Transitions');
    expect(await page.evaluate(() => (window as Window & { __vtCalls?: number }).__vtCalls)).toBeGreaterThan(0);
    expect(await page.evaluate(() => document.documentElement.dataset.rotaAnimada ?? null)).toBe('true');
  });
});
