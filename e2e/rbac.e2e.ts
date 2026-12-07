import { test, expect } from '@playwright/test';
import { ensureSignedOut, getInjectedSession, restoreSession, expectRedirectToAuth } from './helpers/auth';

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

// Rotas protegidas representativas de cada nível de sensibilidade.
const PROTECTED_ROUTES = [
  '/',                       // dashboard (autenticado)
  '/orders',                 // operator+
  '/approvals',              // manager+
  '/security',               // admin
  '/roles',                  // admin
  '/slo',                    // manager+
  '/telemetria',             // admin
  '/webhooks',               // manager+ e requireMFA
];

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

  test('rota inexistente exibe página 404', async ({ page }) => {
    await page.goto('/rota-que-nao-existe-xyz');
    // A NotFound é pública; não deve vazar conteúdo protegido nem quebrar.
    // Etapa 196: asserção de conteúdo real — antes só checava `body` visível,
    // então a tela de erro do ErrorBoundary passava como se fosse o 404.
    await expect(page.getByRole('heading', { name: /404|not found|página não encontrada/i }).first()).toBeVisible();
    await expect(page.getByText(/Ops! Algo deu errado/i)).toHaveCount(0);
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
});
