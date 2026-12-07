import { test, expect } from '@playwright/test';
import { estadoSeExistir } from './helpers/papeis';

/**
 * RBAC com sessão real por papel (etapa 185).
 *
 * O `global-setup` grava `e2e/.auth/viewer.json` (e `admin.json`) a partir das
 * credenciais `E2E_<PAPEL>_EMAIL`/`E2E_<PAPEL>_PASSWORD`. Sem essas variáveis o
 * arquivo não existe, `storageState` fica `undefined`, o app abre deslogado e o
 * teste se declara pulado com motivo explícito — nunca falha por falta de
 * credencial, e o job do CI cobra as credenciais via `check-e2e-credenciais.mjs`.
 */

const estadoViewer = estadoSeExistir('viewer');
const motivoSemSessao = 'Sem sessão do papel viewer (E2E_VIEWER_EMAIL/E2E_VIEWER_PASSWORD não geraram e2e/.auth/viewer.json).';

test.describe('RBAC — viewer autenticado', () => {
  test.use({ storageState: estadoViewer });

  test('viewer acessa o dashboard', async ({ page }) => {
    test.skip(!estadoViewer, motivoSemSessao);
    await page.goto('/');
    // O dashboard usa realtime/polling, então "networkidle" nunca ocorre;
    // aguardamos o menu lateral autenticado renderizar.
    await expect(page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible({ timeout: 20_000 });
    await expect(page).not.toHaveURL(/\/auth/);
  });

  test('viewer não fica preso na tela de login em rota protegida', async ({ page }) => {
    test.skip(!estadoViewer, motivoSemSessao);
    await page.goto('/orders');
    await page.waitForLoadState('domcontentloaded');
    await expect(page).not.toHaveURL(/\/auth/);
  });

  for (const rotaDeAdmin of ['/security', '/roles']) {
    test(`viewer é barrado em ${rotaDeAdmin}`, async ({ page }) => {
      test.skip(!estadoViewer, motivoSemSessao);
      await page.goto(rotaDeAdmin);
      // Hierarquia default-deny: a rota exige admin, então o viewer nunca pode
      // ver o conteúdo dela — ou o app manda para /unauthorized, ou a rota nem é
      // montada. O que não pode acontecer é ele seguir logado na página.
      await page.waitForLoadState('domcontentloaded');
      await expect(page).not.toHaveURL(/\/auth/);
      const url = new URL(page.url());
      expect(url.pathname === '/unauthorized' || !url.pathname.startsWith(rotaDeAdmin)).toBeTruthy();
    });
  }
});
