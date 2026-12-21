import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Item 474: regressao do Voltar nos tres tamanhos de tela.
 *
 * A rota /reports/advanced tem pai declarado (/reports) no route-config, entao
 * o destino e previsivel em qualquer viewport e independe da pilha anterior.
 * Desktop e tablet usam o BackButton do cabecalho; celular usa o botao "Voltar"
 * da barra inferior.
 */

// O dev server compila o chunk da rota na primeira abertura; 60 s cobrem a
// carga a frio com os tres viewports rodando em paralelo.
test.describe.configure({ timeout: 60_000 });

async function abrirRelatoriosAvancados(page: Page) {
  const abriu = await abrirFluxo(page, '/reports/advanced');
  exigirAcesso(abriu);
  await expect(page).toHaveURL(/\/reports\/advanced/);
}

async function clicarVoltarDoCabecalho(page: Page) {
  // Item 609: o BackButton do cabecalho virou link real; o papel acessivel e `link`.
  const voltar = page.getByRole('link', { name: /^Voltar para/ }).first();
  await expect(voltar).toBeVisible({ timeout: 30_000 });
  await voltar.click();
}

test.describe('Voltar em /reports/advanced — desktop', () => {
  test.use({ viewport: { width: 1280, height: 900 } });

  test('desktop: o botao do cabecalho leva a tela pai (/reports)', async ({ page }) => {
    await abrirRelatoriosAvancados(page);

    await clicarVoltarDoCabecalho(page);
    await expect(page).toHaveURL(/\/reports$/);
  });
});

test.describe('Voltar em /reports/advanced — celular', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('celular: o botao Voltar da barra inferior leva a tela pai (/reports)', async ({ page }) => {
    await abrirRelatoriosAvancados(page);
    const barra = page.getByRole('navigation', { name: 'Navegação inferior' });
    await expect(barra).toBeVisible({ timeout: 30_000 });

    await barra.getByRole('button', { name: /^Voltar/ }).click();
    await expect(page).toHaveURL(/\/reports$/);
  });
});

test.describe('Voltar em /reports/advanced — tablet', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('tablet: o Voltar leva a tela pai (/reports) sem sair do sistema', async ({ page }) => {
    await abrirRelatoriosAvancados(page);

    // Em 768px o menu inferior (md:hidden) ja sumiu; o cabecalho continua.
    await expect(page.getByRole('navigation', { name: 'Navegação inferior' })).toBeHidden();
    await clicarVoltarDoCabecalho(page);
    await expect(page).toHaveURL(/\/reports$/);
  });
});
