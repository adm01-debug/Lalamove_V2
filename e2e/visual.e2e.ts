import { readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test, expect, type Page } from '@playwright/test';
import { estadoSeExistir } from './helpers/papeis';

/**
 * Etapa 188: regressao visual das telas de entrada e das telas de trabalho.
 *
 * Os quadros sao gerados no mesmo ambiente do CI (Ubuntu + chromium do
 * Playwright), com fonte, escala e `deviceScaleFactor` fixos: um print tirado no
 * Windows nao serve como referencia.
 *
 * Tolerancia 0.2 % do plano, animacoes desligadas e caret escondido para o
 * quadro nao depender do momento em que o print foi tirado.
 *
 * Cobertura atual: telas de login (4 quadros versionados). As telas internas
 * (/dashboard, /orders) ainda NAO tem `.png` de referencia, por isso se declaram
 * puladas com motivo; ver `quadroExiste`.
 */
const TOLERANCIA = { maxDiffPixelRatio: 0.002 };

/** Espera as fontes da pagina estarem prontas: sem isso o quadro muda de largura. */
async function esperarFontes(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

async function prepararTema(page: Page, tema: 'light' | 'dark') {
  await page.addInitScript((valor) => {
    window.localStorage.setItem('lalamove-guardian-theme', valor);
  }, tema);
}

test.describe('Regressao visual — tela de login', () => {
  for (const tema of ['light', 'dark'] as const) {
    test(`login no desktop (${tema})`, async ({ page }) => {
      await prepararTema(page, tema);
      await page.goto('/auth');
      await expect(page.getByRole('heading', { name: 'Lalamove Intelligence' })).toBeVisible();
      await esperarFontes(page);
      await expect(page).toHaveScreenshot(`login-desktop-${tema}.png`, {
        ...TOLERANCIA,
        animations: 'disabled',
        caret: 'hide',
      });
    });

    test(`login no celular (${tema})`, async ({ page }) => {
      await prepararTema(page, tema);
      await page.setViewportSize({ width: 390, height: 844 });
      await page.goto('/auth');
      await expect(page.getByRole('heading', { name: 'Lalamove Intelligence' })).toBeVisible();
      await esperarFontes(page);
      await expect(page).toHaveScreenshot(`login-mobile-${tema}.png`, {
        ...TOLERANCIA,
        animations: 'disabled',
        caret: 'hide',
      });
    });
  }
});

/**
 * Telas internas dependem de sessao. Sem `e2e/.auth/<papel>.json` o teste se
 * declara pulado, igual ao resto da suite autenticada — nunca falha por falta de
 * credencial.
 */
const estadoAdmin = estadoSeExistir('admin');
const motivoSemSessao = 'Sem sessao admin (E2E_ADMIN_EMAIL/E2E_ADMIN_PASSWORD nao geraram e2e/.auth/admin.json).';

/**
 * Os quadros das telas internas nunca foram versionados: a PR que trouxe a etapa
 * 188 so tinha sessao para gerar os da tela de login. Sem o `.png` de referencia
 * o `toHaveScreenshot` escreve o arquivo e FALHA, deixando o run autenticado
 * vermelho para sempre. Enquanto o quadro nao existir, o teste se declara pulado
 * com motivo — e volta a rodar sozinho assim que alguem versionar o `.png`.
 *
 * Os dois quadros existem em `refs/autosave/claude/feat-testes-visuais-261209-1450`
 * (e na tag `arquivo/20261216/feat-testes-visuais-261209-1450`), gerados antes da
 * reforma do dashboard: servem de referencia visual, mas NAO como baseline —
 * versionar um quadro velho transformaria o run autenticado em vermelho por
 * diferenca de layout. O baseline tem de ser regerado com
 * `--update-snapshots` quando houver sessao (`E2E_ADMIN_EMAIL`/`E2E_ADMIN_PASSWORD`).
 */
const DIR_SNAPSHOTS = resolve(dirname(fileURLToPath(import.meta.url)), 'visual.e2e.ts-snapshots');

function quadroExiste(nome: string): boolean {
  try {
    return readdirSync(DIR_SNAPSHOTS).some((arquivo) => arquivo.startsWith(`${nome}-chromium`));
  } catch {
    return false;
  }
}

function motivoSemQuadro(nome: string): string {
  return `Sem quadro de referencia para "${nome}": o .png nao foi versionado em e2e/visual.e2e.ts-snapshots (regressao visual autenticada ainda sem baseline).`;
}

test.describe('Regressao visual — telas de trabalho', () => {
  test.use({ storageState: estadoAdmin });

  for (const rota of ['/dashboard', '/orders'] as const) {
    test(`${rota} no desktop (light)`, async ({ page }) => {
      test.skip(!estadoAdmin, motivoSemSessao);
      const quadro = `${rota.replace('/', '')}-desktop-light`;
      test.skip(!quadroExiste(quadro), motivoSemQuadro(quadro));
      await prepararTema(page, 'light');
      await page.goto(rota);
      await expect(page.getByRole('link', { name: 'Dashboard' }).first()).toBeVisible({ timeout: 20_000 });
      await esperarFontes(page);
      await expect(page).toHaveScreenshot(`${quadro}.png`, {
        ...TOLERANCIA,
        animations: 'disabled',
        caret: 'hide',
        fullPage: false,
      });
    });
  }
});
