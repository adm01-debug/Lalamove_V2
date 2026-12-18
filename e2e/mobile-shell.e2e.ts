import { test, expect } from '@playwright/test';
import { ensureSignedOut, expectRedirectToAuth } from './helpers/auth';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Shell responsivo nos aparelhos de referência (etapa 185).
 *
 * Roda nos projetos `Pixel 7` e `iPhone 14` do `playwright.config.ts`. O shell
 * público precisa funcionar no celular sem depender de sessão: login legível,
 * campos tocáveis e sem rolagem horizontal.
 */

test.describe('Shell mobile', () => {
  test.beforeEach(async ({ page }) => {
    await ensureSignedOut(page);
  });

  test('a tela de login abre no celular sem rolagem horizontal', async ({ page }, testInfo) => {
    await page.goto('/auth');
    await expect(page.getByRole('heading', { name: 'Lalamove Intelligence' })).toBeVisible();

    // Largura de referência do projeto (Pixel 7 = 412, iPhone 14 = 390).
    const largura = page.viewportSize()!.width;
    expect(largura).toBeLessThan(500);
    expect(testInfo.project.name).toMatch(/Pixel 7|iPhone 14/);

    const campoEmail = page.getByLabel(/e-?mail/i).first();
    await expect(campoEmail).toBeVisible();
    const caixa = await campoEmail.boundingBox();
    expect(caixa).not.toBeNull();
    // Alvo de toque confortável (>= 40px de altura) e dentro da tela.
    expect(caixa!.height).toBeGreaterThanOrEqual(40);
    expect(caixa!.x).toBeGreaterThanOrEqual(0);
    expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura);

    const rolagem = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(rolagem).toBeLessThanOrEqual(1);
  });

  test('rota protegida no celular leva ao login em vez de quebrar', async ({ page }) => {
    await page.goto('/orders');
    await expectRedirectToAuth(page);
    await expect(page.getByRole('heading', { name: 'Lalamove Intelligence' })).toBeVisible();
  });
});

/**
 * Item 514 (UX-184): navegacao logada nos aparelhos de referencia.
 *
 * Os testes acima cobrem so o shell publico (login). Aqui a sessao sintetica
 * abre o app autenticado no celular e exercita os tres caminhos que so existem
 * em tela pequena: o menu lateral em gaveta, o FAB da acao primaria da rota e o
 * botao Voltar da barra inferior.
 */
test.describe.configure({ timeout: 60_000 });

test.describe('Navegacao logada no celular', () => {
  test('abre o menu em gaveta e navega para Pedidos', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/');
    exigirAcesso(abriu);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Dashboard', {
      timeout: 30_000,
    });

    await page.getByRole('button', { name: 'Abrir menu' }).click();
    const menu = page.getByRole('navigation', { name: 'Navegação principal (mobile)' });
    await expect(menu).toBeVisible();
    await menu.getByRole('link', { name: 'Pedidos' }).click();

    await expect(page).toHaveURL(/\/orders$/);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Pedidos', { timeout: 30_000 });
  });

  test('FAB de Pedidos abre o diálogo de novo pedido', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/orders');
    exigirAcesso(abriu);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Pedidos', { timeout: 30_000 });

    const fab = page.getByRole('button', { name: 'Novo pedido' });
    await expect(fab).toBeVisible({ timeout: 30_000 });
    await fab.click();

    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toBeVisible({ timeout: 30_000 });
    await expect(dialogo.getByText(/Novo Pedido \(Lalamove Guardian\)/)).toBeVisible();
  });

  test('botoes do menu Mais respeitam alvo de toque 44x44', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/');
    exigirAcesso(abriu);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Dashboard', {
      timeout: 30_000,
    });

    const barra = page.getByRole('navigation', { name: 'Navegação inferior' });
    const abas = barra.locator('a, button');
    const totalAbas = await abas.count();
    expect(totalAbas).toBeGreaterThan(0);
    for (let i = 0; i < totalAbas; i++) {
      const caixa = await abas.nth(i).boundingBox();
      expect(caixa, `aba ${i} da barra inferior sem caixa`).not.toBeNull();
      expect(caixa!.width, `largura da aba ${i}`).toBeGreaterThanOrEqual(44);
      expect(caixa!.height, `altura da aba ${i}`).toBeGreaterThanOrEqual(44);
    }
    await barra.getByRole('button', { name: /^Mais/ }).click();
    const menu = page.getByRole('dialog');
    await expect(menu).toBeVisible({ timeout: 30_000 });

    const botoes = menu.locator('button');
    const total = await botoes.count();
    expect(total).toBeGreaterThan(0);
    for (let i = 0; i < total; i++) {
      const caixa = await botoes.nth(i).boundingBox();
      expect(caixa, `botao ${i} do menu Mais sem caixa`).not.toBeNull();
      expect(caixa!.width, `largura do botao ${i}`).toBeGreaterThanOrEqual(44);
      expect(caixa!.height, `altura do botao ${i}`).toBeGreaterThanOrEqual(44);
    }
  });

  test('Voltar da barra inferior sobe de /reports/advanced para /reports', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/reports/advanced');
    exigirAcesso(abriu);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Relatórios Avançados', {
      timeout: 30_000,
    });

    const barra = page.getByRole('navigation', { name: 'Navegação inferior' });
    await expect(barra).toBeVisible();
    await barra.getByRole('button', { name: /^Voltar/ }).click();

    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.locator('[data-titulo-da-rota]')).toHaveText('Relatórios', {
      timeout: 30_000,
    });
  });
});
