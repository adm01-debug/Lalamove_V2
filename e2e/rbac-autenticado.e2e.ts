import { test, expect, type Page } from '@playwright/test';
import { estadoSeExistir, type PapelE2E } from './helpers/papeis';
import { rotasAcessiveisPor, rotasAcimaDe, type Papel } from './helpers/rotas-inventario';

/**
 * RBAC com sessão real por papel (etapas 60 e 185).
 *
 * O `global-setup` grava `e2e/.auth/<papel>.json` a partir das credenciais
 * `E2E_<PAPEL>_EMAIL`/`E2E_<PAPEL>_PASSWORD`. Sem essas variáveis o arquivo não
 * existe, `storageState` fica `undefined`, o app abre deslogado e o teste se
 * declara pulado com motivo explícito — nunca falha por falta de credencial, e o
 * job do CI cobra as credenciais via `check-e2e-credenciais.mjs`.
 *
 * A matriz de rotas vem do inventário de `src/App.tsx` (etapa 60), não de uma
 * lista escrita à mão: mudar o `requiredRole` de uma rota passa a ser cobrado no
 * próximo push. Cobrimos os quatro papéis — `admin`, `manager`, `operator` e
 * `viewer` — e o `admin` é o único sem rota acima dele.
 */

const PAPEIS_MATRIZ: readonly Papel[] = ['admin', 'manager', 'operator', 'viewer'] as const;

/** Quantas rotas do próprio papel são visitadas de fato (o resto é barrado de todo). */
const AMOSTRA_ACESSO = 3;

/** O guard resolve o papel no cliente depois do primeiro render: espera até 5s. */
async function esperarSaidaDaRota(page: Page, caminho: string) {
  const prazo = Date.now() + 5_000;
  while (Date.now() < prazo) {
    const atual = new URL(page.url()).pathname;
    if (atual === '/unauthorized' || !atual.startsWith(caminho)) return;
    await page.waitForTimeout(250);
  }
}

function motivoSemSessao(papel: PapelE2E): string {
  const env = `E2E_${papel.toUpperCase()}_EMAIL/E2E_${papel.toUpperCase()}_PASSWORD`;
  return `Sem sessão do papel ${papel} (${env} não geraram e2e/.auth/${papel}.json).`;
}

for (const papel of PAPEIS_MATRIZ) {
  const estado = estadoSeExistir(papel);
  const acima = rotasAcimaDe(papel);
  const proprias = rotasAcessiveisPor(papel);
  const amostra = proprias.slice(0, AMOSTRA_ACESSO);

  test.describe(`RBAC — ${papel} autenticado`, () => {
    test.use({ storageState: estado });

    test(`${papel} entra no dashboard sem cair no login`, async ({ page }) => {
      test.skip(!estado, motivoSemSessao(papel));
      await page.goto('/');
      // O dashboard usa realtime/polling, então "networkidle" nunca ocorre;
      // aguardamos o menu lateral autenticado renderizar.
      await expect(page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible({ timeout: 20_000 });
      await expect(page).not.toHaveURL(/\/auth/);
    });

    test(`${papel} é barrado nas ${acima.length} rotas acima do seu papel`, async ({ page }) => {
      test.skip(!estado, motivoSemSessao(papel));
      test.setTimeout(30_000 + acima.length * 6_000);

      const vazadas: string[] = [];
      for (const rota of acima) {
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
      expect(vazadas, `rotas que o ${papel} acessou sem o papel exigido`).toEqual([]);
    });

    test(`${papel} alcança as rotas do seu papel`, async ({ page }) => {
      test.skip(!estado, motivoSemSessao(papel));
      test.setTimeout(60_000);

      const bloqueadas: string[] = [];
      for (const rota of amostra) {
        await page.goto(rota.caminho);
        await page.waitForLoadState('domcontentloaded');
        const atual = new URL(page.url()).pathname;
        if (/\/auth/.test(page.url()) || atual === '/unauthorized') {
          bloqueadas.push(rota.caminho);
        }
      }
      expect(bloqueadas, `rotas de ${papel} que barraram o ${papel}`).toEqual([]);
    });
  });
}