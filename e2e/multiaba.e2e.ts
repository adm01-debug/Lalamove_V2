import { test, expect } from '@playwright/test';
import type { Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Item 660: sincronia entre duas abas do mesmo navegador.
 *
 * O canal existe no app desde o item 509 (`src/lib/uiChannel.ts`): tema, menu
 * lateral e a troca de sessão, via `BroadcastChannel` com queda para o evento
 * `storage`. Nenhum spec abria uma segunda aba, então uma regressão nesse canal
 * passava sem ninguém ver.
 *
 * As duas abas vivem no mesmo contexto do Playwright e, portanto, no mesmo
 * localStorage — como duas abas do navegador real.
 */
const CHAVE_TEMA = 'lalamove-guardian-theme';
const MENU_DA_CONTA = 'Menu da conta';

async function esperarShellAutenticado(page: Page): Promise<void> {
  await expect(page.getByRole('button', { name: 'Alterar tema' })).toBeVisible({ timeout: 20_000 });
}

/** Diagnostico temporario: despeja rota, titulo, texto e storage da aba. */
async function despejarEstado(page: Page, etiqueta: string): Promise<void> {
  const info = await page.evaluate(() => ({
    url: location.href,
    texto: document.body.innerText.slice(0, 400),
    chaves: Object.keys(window.localStorage),
  }));
  console.log(`[${etiqueta}]`, JSON.stringify(info));
}

test.describe('Duas abas — sincronia (item 660)', () => {
  test('trocar o tema numa aba troca na outra sem recarregar', async ({ page, context }) => {
    const abriu = await abrirFluxo(page, '/');
    exigirAcesso(abriu);

    const outraAba = await context.newPage();
    try {
      await abrirFluxo(outraAba, '/');
      exigirAcesso(!outraAba.url().includes('/auth'));
      await despejarEstado(page, 'aba1');
      await despejarEstado(outraAba, 'aba2');
      await esperarShellAutenticado(page);
      await esperarShellAutenticado(outraAba);

      // Estado de partida estável nas duas abas.
      await page.getByRole('button', { name: 'Alterar tema' }).click();
      await page.getByRole('menuitem', { name: 'Claro' }).click();
      await expect(page.locator('html')).not.toHaveClass(/dark/, { timeout: 10_000 });
      await expect(outraAba.locator('html')).not.toHaveClass(/dark/, { timeout: 10_000 });

      // A troca acontece só na primeira aba.
      await page.getByRole('button', { name: 'Alterar tema' }).click();
      await page.getByRole('menuitem', { name: 'Escuro' }).click();

      await expect(page.locator('html')).toHaveClass(/dark/, { timeout: 10_000 });
      await expect(outraAba.locator('html')).toHaveClass(/dark/, { timeout: 10_000 });
      expect(await outraAba.evaluate((chave) => window.localStorage.getItem(chave), CHAVE_TEMA)).toBe('dark');
      // A outra aba não recarregou: continua na mesma rota.
      expect(new URL(outraAba.url()).pathname).toBe('/');

      // E o caminho de volta também propaga.
      await page.getByRole('button', { name: 'Alterar tema' }).click();
      await page.getByRole('menuitem', { name: 'Claro' }).click();
      await expect(outraAba.locator('html')).not.toHaveClass(/dark/, { timeout: 10_000 });
    } finally {
      await outraAba.close();
    }
  });

  test('sair numa aba encerra a sessão na outra', async ({ page, context }) => {
    const abriu = await abrirFluxo(page, '/');
    exigirAcesso(abriu);

    const outraAba = await context.newPage();
    try {
      await abrirFluxo(outraAba, '/');
      exigirAcesso(!outraAba.url().includes('/auth'));
      await esperarShellAutenticado(page);

      await page.getByRole('button', { name: MENU_DA_CONTA }).click();
      await page.getByRole('menuitem', { name: 'Sair' }).click();

      // A outra aba perde a sessão compartilhada e cai no login, sem recarregar à mão.
      await expect(outraAba).toHaveURL(/\/auth/, { timeout: 20_000 });
    } finally {
      await outraAba.close();
    }
  });
});
