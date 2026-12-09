import { test, expect } from '@playwright/test';
import { estadoSeExistir } from './helpers/papeis';
import { rotasAcessiveisPor, rotasAcimaDe } from './helpers/rotas-inventario';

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

  /**
   * Etapa 60: a matriz vem do inventario de `src/App.tsx`. Antes o spec cobria 2
   * rotas de admin; hoje cobra as 34 rotas de operator/manager/admin de uma vez,
   * e o mesmo inventario alimenta o teste de anonimato em `rbac.e2e.ts`.
   *
   * O guard resolve o papel no cliente depois do primeiro render, entao esperamos
   * ate 5s pela saida da rota proibida antes de acusar vazamento.
   */
  async function esperarSaidaDaRota(page: import('@playwright/test').Page, caminho: string) {
    const prazo = Date.now() + 5_000;
    while (Date.now() < prazo) {
      const atual = new URL(page.url()).pathname;
      if (atual === '/unauthorized' || !atual.startsWith(caminho)) return;
      await page.waitForTimeout(250);
    }
  }

  test('viewer é barrado em toda rota acima do seu papel', async ({ page }) => {
    test.skip(!estadoViewer, motivoSemSessao);
    test.setTimeout(240_000);

    const vazadas: string[] = [];
    for (const rota of rotasAcimaDe('viewer')) {
      await page.goto(rota.caminho);
      await page.waitForLoadState('domcontentloaded');
      await esperarSaidaDaRota(page, rota.caminho);
      if (/\/auth/.test(page.url())) {
        vazadas.push(`${rota.caminho} (caiu no /auth)`);
        continue;
      }
      const atual = new URL(page.url()).pathname;
      if (atual !== '/unauthorized' && atual.startsWith(rota.caminho)) {
        vazadas.push(`${rota.caminho} (papel exigido: ${rota.papel})`);
      }
    }
    expect(vazadas, 'rotas que o viewer acessou sem o papel exigido').toEqual([]);
  });

  test('viewer alcança todas as rotas do seu papel', async ({ page }) => {
    test.skip(!estadoViewer, motivoSemSessao);
    test.setTimeout(180_000);

    const bloqueadas: string[] = [];
    for (const rota of rotasAcessiveisPor('viewer')) {
      await page.goto(rota.caminho);
      await page.waitForLoadState('domcontentloaded');
      const atual = new URL(page.url()).pathname;
      if (/\/auth/.test(page.url()) || atual === '/unauthorized') {
        bloqueadas.push(rota.caminho);
      }
    }
    expect(bloqueadas, 'rotas de viewer que barraram o viewer').toEqual([]);
  });
});
