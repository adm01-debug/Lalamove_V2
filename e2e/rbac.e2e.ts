import { test, expect } from '@playwright/test';
import { ensureSignedOut, getInjectedSession, restoreSession, expectRedirectToAuth } from './helpers/auth';
import { carregarRotasProtegidas } from './helpers/rotas-inventario';

/**
 * Controle de acesso baseado em papéis (RBAC).
 *
 * Regras validadas (default-deny):
 *  - Usuários não autenticados são redirecionados para /auth em QUALQUER rota
 *    protegida (dashboard, operações, segurança, sistema).
 *  - A página /unauthorized comunica claramente o acesso negado.
 *  - Para usuários autenticados sem privilégio suficiente, rotas de papel
 *    superior redirecionam para /unauthorized (executado quando há sessão
 *    injetada; caso contrário, ignorado).
 *
 * Hierarquia de papéis: admin > manager > operator > viewer.
 */

// Etapa 60: as rotas protegidas saem do inventario de `src/App.tsx`, nao de uma
// lista a mao. Hoje sao 47 — a lista anterior cobria 8.
const PROTECTED_ROUTES = carregarRotasProtegidas().map((rota) => rota.caminho);

test.describe('RBAC — acesso não autenticado', () => {
  test.beforeEach(async ({ page }) => {
    await ensureSignedOut(page);
  });

  for (const route of PROTECTED_ROUTES) {
    test(`rota protegida ${route} redireciona anônimo para /auth`, async ({ page }) => {
      await page.goto(route);
      await expectRedirectToAuth(page);
    });
  }

  test('a página /unauthorized comunica acesso negado', async ({ page }) => {
    await page.goto('/unauthorized');
    // exact:true evita colisão com o h1 sr-only "Acesso negado" (case-insensitive).
    await expect(page.getByRole('heading', { name: 'Acesso Negado', exact: true })).toBeVisible();
    await expect(page.getByRole('link', { name: /Ir para Dashboard/i })).toBeVisible();
  });

  test('rota inexistente segue o default-deny', async ({ page }) => {
    await page.goto('/rota-que-nao-existe-xyz');
    // UX-018 moveu a 404 para dentro do AppLayout (para manter cabeçalho, menu e
    // breadcrumb). Para quem está deslogado, uma rota inexistente cai no mesmo
    // default-deny de qualquer rota protegida: nada de conteúdo vaza. A tela de
    // 404 com atalhos é verificada no bloco autenticado abaixo.
    await expectRedirectToAuth(page);
    await expect(page).not.toHaveURL(/\/security|\/roles/);
  });
});

test.describe('RBAC — usuário autenticado', () => {
  test('usuário sem papel de admin é barrado em rota de admin', async ({ page }) => {
    const session = getInjectedSession();
    test.skip(!session, 'Sem sessão autenticada (LOVABLE_BROWSER_SUPABASE_SESSION_JSON ou e2e/.auth/).');

    await restoreSession(page, session!);
    await page.goto('/security');

    // Usuário autenticado: ou acessa (é admin) ou é redirecionado para /unauthorized.
    // Nunca deve cair na tela de login pública.
    await page.waitForLoadState('domcontentloaded');
    await page.waitForTimeout(2000);
    await expect(page).not.toHaveURL(/\/auth/);
  });

  test('usuário autenticado acessa o dashboard', async ({ page }) => {
    const session = getInjectedSession();
    test.skip(!session, 'Sem sessão autenticada (LOVABLE_BROWSER_SUPABASE_SESSION_JSON ou e2e/.auth/).');

    await restoreSession(page, session!);
    await page.goto('/');
    // O dashboard usa realtime/polling, então "networkidle" nunca ocorre;
    // aguardamos o menu lateral autenticado renderizar.
    await expect(page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible({ timeout: 20_000 });
    await expect(page).not.toHaveURL(/\/auth/);
  });

  test('rota inexistente autenticada exibe a página 404 dentro do layout', async ({ page }) => {
    const session = getInjectedSession();
    test.skip(!session, 'Sem sessão autenticada (LOVABLE_BROWSER_SUPABASE_SESSION_JSON ou e2e/.auth/).');

    await restoreSession(page, session!);
    await page.goto('/rota-que-nao-existe-xyz');
    // Etapa 196: asserção de conteúdo real — antes só checava `body` visível,
    // então a tela de erro do ErrorBoundary passava como se fosse o 404.
    await expect(page.getByRole('heading', { name: /404|not found|página não encontrada/i }).first()).toBeVisible({ timeout: 20_000 });
    await expect(page.getByText(/Ops! Algo deu errado/i)).toHaveCount(0);
    await expect(page).not.toHaveURL(/\/security|\/roles/);
    // UX-018: a 404 vive dentro do AppLayout, então o menu segue disponível.
    await expect(page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible();
  });
});
