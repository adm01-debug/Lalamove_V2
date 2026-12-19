import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso, type LinhasFixture } from './helpers/fluxo';
import { coletarErrosDeConsole, conferirSemErroDeConsole } from './helpers/console';

/**
 * Item 677 (UX-187, etapa 187): E2E do Voltar do navegador em 6 cenarios.
 *
 * O objetivo do plano e provar as etapas 145-154: `replace` para filtro (o
 * Voltar nao gasta um clique por filtro) e `push` para passo do usuario
 * (pagina, aba, modal, wizard) — nesses, o Voltar desfaz exatamente um passo.
 *
 * Sessao sintetica (mesmo padrao de `abrirFluxo`): roda no CI sem conta real.
 */

const PEDIDO_FIXTURE = {
  id: 'LAL-VOLTAR-0001',
  status: 'ON_GOING',
  driver: { name: 'Motorista Fixture', phone: '(11) 90000-0000' },
  vehicle_type: 'MOTORCYCLE',
  total_cost: 42.5,
  currency: 'BRL',
  tags: [],
  share_link: null,
  created_at: '2026-12-10T09:00:00.000Z',
  updated_at: '2026-12-10T09:10:00.000Z',
};

/** 45 pedidos sinteticos: a pagina 1 da lista ganha o botao "Proxima". */
function pedidosParaPaginacao(): LinhasFixture {
  const pedidos = Array.from({ length: 45 }, (_, i) => ({
    ...PEDIDO_FIXTURE,
    id: `LAL-PAGINA-${String(i + 1).padStart(4, '0')}`,
  }));
  return { lalamove_orders: pedidos };
}

async function abrir(page: Page, rota: string, linhas: LinhasFixture = {}) {
  const abriu = await abrirFluxo(page, rota, linhas);
  exigirAcesso(abriu);
}

test.describe('Voltar do navegador (etapa 187)', () => {
  test('1. filtro usa replace: o Voltar nao desfaz filtro nem exige um clique por filtro', async ({ page }) => {
    const erros = coletarErrosDeConsole(page);
    await abrir(page, '/alerts');

    // O cartao de severidade e um Card clicavel (nao um <button>).
    const critico = page.locator('span.sm\\:inline', { hasText: 'Alertas críticos' }).first();
    await expect(critico).toBeVisible({ timeout: 20_000 });
    await critico.click();
    await expect(page).toHaveURL(/severity=CRITICAL/, { timeout: 15_000 });

    // O filtro nao criou entrada de historico propria: o primeiro Voltar sai da
    // tela (nao "desfaz o filtro").
    await page.goBack();
    await expect.poll(() => page.url(), { timeout: 15_000 }).not.toContain('/alerts');
    conferirSemErroDeConsole(erros);
  });

  test('2. paginacao empilha: o Voltar volta para a pagina anterior', async ({ page }) => {
    await abrir(page, '/orders?status=ALL', pedidosParaPaginacao());

    const proxima = page.getByRole('button', { name: /Próxima/ });
    await expect(proxima).toBeEnabled({ timeout: 20_000 });
    await proxima.click();
    await expect(page).toHaveURL(/page=2/, { timeout: 15_000 });

    await page.goBack();
    await expect(page).not.toHaveURL(/page=2/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/orders/, { timeout: 15_000 });
  });

  test('3. abrir modal empilha: o Voltar fecha o detalhe e mantem o filtro', async ({ page }) => {
    await abrir(page, '/orders?status=ALL', { lalamove_orders: [PEDIDO_FIXTURE] });

    await page.getByRole('button', { name: /Ver Detalhes|Detalhes/i }).first().click();
    await expect(page).toHaveURL(/pedido=LAL-VOLTAR-0001/, { timeout: 15_000 });
    const dialogo = page.getByRole('dialog');
    await expect(dialogo).toBeVisible({ timeout: 15_000 });
    // O esqueleto (`aria-busy`) tambem e um dialog: espera o modal real montar.
    await expect(page.locator('[role="dialog"][aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 });
    await expect(
      dialogo.getByRole('button', { name: 'Fechar', exact: true }),
    ).toBeVisible({ timeout: 20_000 });

    await page.goBack();
    await expect(dialogo).toHaveCount(0, { timeout: 15_000 });
    await expect(page).not.toHaveURL(/pedido=/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/orders/, { timeout: 15_000 });
  });

  test('4. mudar aba interna empilha: o Voltar devolve a aba anterior', async ({ page }) => {
    await abrir(page, '/reports');

    const distribuicao = page.getByRole('tab', { name: 'Distribuição' });
    await expect(distribuicao).toBeVisible({ timeout: 20_000 });
    await distribuicao.click();
    await expect(page).toHaveURL(/aba=distribution/, { timeout: 15_000 });

    await page.goBack();
    await expect(page).not.toHaveURL(/aba=distribution/, { timeout: 15_000 });
    await expect(page).toHaveURL(/\/reports/, { timeout: 15_000 });
  });

  test('5. login respeita a origem: depois de entrar, o Voltar nao volta ao formulario', async ({ page }) => {
    // Mock do token do Supabase Auth (mesmo padrao de e2e/login-lockout.e2e.ts).
    const expiraEm = Math.floor(Date.now() / 1000) + 7200;
    const base64url = (valor: object) => Buffer.from(JSON.stringify(valor)).toString('base64url');
    const payload = {
      sub: '00000000-0000-4000-8000-000000000001',
      role: 'authenticated',
      aud: 'authenticated',
      email: 'voltar-e2e@exemplo.test',
      exp: expiraEm,
      iat: expiraEm - 7200,
      session_id: '00000000-0000-4000-8000-000000000002',
    };
    const accessToken = `${base64url({ alg: 'HS256', typ: 'JWT' })}.${base64url(payload)}.fixture`;
    await page.route(/\/auth\/v1\/token(\?|$)/, (rota) =>
      rota.fulfill({
        status: 200,
        contentType: 'application/json',
        headers: { 'access-control-allow-origin': '*' },
        body: JSON.stringify({
          access_token: accessToken,
          token_type: 'bearer',
          expires_in: 7200,
          refresh_token: 'fixture',
          user: {
            id: payload.sub,
            aud: 'authenticated',
            role: 'authenticated',
            email: payload.email,
            app_metadata: { provider: 'email', providers: ['email'] },
            user_metadata: {},
            created_at: '2026-01-01T00:00:00.000Z',
          },
        }),
      }),
    );

    await page.goto('/auth');
    await page.getByLabel('Email').fill(payload.email);
    await page.getByLabel('Senha', { exact: true }).fill('senha-fixture');
    await page.getByRole('button', { name: 'Entrar', exact: true }).click();

    // Saiu do formulario autenticado e a entrada do login foi substituida
    // (`<Navigate replace />`): o Voltar nao devolve o formulario ja logado.
    await expect(page).not.toHaveURL(/\/auth/, { timeout: 30_000 });
    await page.goBack();
    await expect(page).not.toHaveURL(/\/auth/, { timeout: 15_000 });
  });

  test('6. wizard em URL: abrir empilha, o Voltar fecha, e fechar empilha o reabrir', async ({ page }) => {
    const erros = coletarErrosDeConsole(page);
    await abrir(page, '/orders');
    const dialogo = page.getByRole('dialog');

    await page.getByRole('button', { name: /Novo Pedido/i }).first().click();
    await expect(page).toHaveURL(/novo=1/, { timeout: 15_000 });
    await expect(dialogo).toBeVisible({ timeout: 20_000 });

    await page.goBack();
    await expect(dialogo).toHaveCount(0, { timeout: 15_000 });
    await expect(page).not.toHaveURL(/novo=1/, { timeout: 15_000 });

    // Fechar o wizard tambem empilha (etapa 150): o Voltar reabre o que foi fechado.
    await page.getByRole('button', { name: /Novo Pedido/i }).first().click();
    await expect(page).toHaveURL(/novo=1/, { timeout: 15_000 });
    // O esqueleto do wizard (`DialogSkeleton`) conta como dialog e nao fecha:
    // espera o formulario real montar, senao o Close pode cair no esqueleto.
    await expect(page.locator('[role="dialog"][aria-busy="true"]')).toHaveCount(0, { timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Cancelar' }).first()).toBeVisible({ timeout: 20_000 });
    await expect(dialogo).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Close' }).first().click();
    await expect(page).not.toHaveURL(/novo=1/, { timeout: 15_000 });
    await expect(dialogo).toHaveCount(0, { timeout: 15_000 });
    await page.goBack();
    await expect(page).toHaveURL(/novo=1/, { timeout: 15_000 });
    await expect(dialogo).toBeVisible({ timeout: 20_000 });
    await expect(page.getByRole('button', { name: 'Close' }).first()).toBeVisible({ timeout: 20_000 });
    conferirSemErroDeConsole(erros);
  });
});
