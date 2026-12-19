import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';
import { aplicarTela, TELAS_DE_REFERENCIA } from './helpers/viewports';

/**
 * Regressao visual do cabecalho e da navegacao (etapa 189, item 679).
 *
 * 12 baselines = 3 telas (desktop 1280×900, tablet 820×1180, celular 390×844)
 * × 2 temas (claro/escuro) × 2 areas: `header` e a superficie de navegacao
 * (menu lateral `aside` no desktop/tablet; barra inferior `nav` no celular,
 * onde o menu lateral e `hidden md:block`).
 *
 * A sessao e sintetica (`abrirFluxo`), sem credencial: o nome/e-mail do usuario
 * e as tabelas vazias sao sempre os mesmos, entao o quadro e deterministico em
 * qualquer ambiente. Contadores `[data-badge]` e o indicador de busca em
 * segundo plano ficam mascarados — variam com o dado, nao com o layout.
 *
 * Tolerancia 0.2 % do plano; animacoes desligadas e caret escondido; fontes
 * externas bloqueadas para o quadro nao depender da rede.
 */
const TOLERANCIA = { maxDiffPixelRatio: 0.002 };

async function esperarFontes(page: Page) {
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

/**
 * A barra de progresso de rota (`RouteProgressBar`) vive em `top-0 z-[100]` e
 * entra no recorte do cabecalho. Ela so aparece 150 ms depois que um Suspense
 * suspende e some 200 ms depois que a tela monta — inclusive quando um bloco
 * secundario da tela resolve depois do titulo. Exigir que ela fique ausente
 * por 500 ms seguidos garante que nenhuma nova suspensao vai pinta-la no meio
 * do print (e evita contaminar a baseline).
 */
const SELETOR_BARRA_DE_PROGRESSO = '[role="progressbar"][aria-label="Carregando a tela"]';

async function aguardarTelaEstavel(page: Page) {
  const barra = page.locator(SELETOR_BARRA_DE_PROGRESSO);
  const limite = Date.now() + 15_000;
  let ausenteDesde = Date.now();
  while (Date.now() < limite) {
    if ((await barra.count()) > 0) {
      ausenteDesde = Date.now();
    } else if (Date.now() - ausenteDesde >= 500) {
      return;
    }
    await page.waitForTimeout(50);
  }
  throw new Error('A barra de progresso de rota nao ficou ausente por 500 ms em 15 s.');
}

/**
 * As fontes vem do Google Fonts (`index.html`, carregadas com `media="print"` e
 * trocadas por script): se a rede oscila, o quadro sai com a fonte de reserva
 * e o diff estoura. Neutralizar a folha externa deixa a fonte deterministica e
 * o teste independente de internet.
 */
async function bloquearFontesExternas(page: Page) {
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (rota) =>
    rota.fulfill({ status: 200, contentType: 'text/css', body: '' }),
  );
}

async function prepararTema(page: Page, tema: 'light' | 'dark') {
  await page.addInitScript((valor) => {
    window.localStorage.setItem('lalamove-guardian-theme', valor);
  }, tema);
}

function superficieDeNavegacao(page: Page) {
  return page.viewportSize()!.width < 768
    ? page.locator('nav[aria-label="Navegação inferior"]')
    : page.locator('aside[aria-label="Menu lateral de navegação"]');
}

for (const tela of TELAS_DE_REFERENCIA) {
  for (const tema of ['light', 'dark'] as const) {
    test(`${tela.nome} ${tema} — cabecalho e navegacao`, async ({ page }) => {
      await aplicarTela(page, tela);
      await bloquearFontesExternas(page);
      await prepararTema(page, tema);
      const abriu = await abrirFluxo(page, '/orders');
      exigirAcesso(abriu);

      const cabecalho = page.locator('header').first();
      const navegacao = superficieDeNavegacao(page);
      await expect(cabecalho.locator('[data-titulo-da-rota]')).toHaveText('Pedidos', {
        timeout: 30_000,
      });
      await expect(navegacao).toBeVisible();
      await aguardarTelaEstavel(page);
      await esperarFontes(page);

      const mascaras = [
        page.locator('[data-badge]'),
        page.locator('[data-testid="indicador-dados-atualizando"]'),
      ];
      // A barra de progresso de rota ou a animacao de entrada do titulo podem
      // estar em curso no primeiro quadro: o toHaveScreenshot ja repete sozinho
      // ate 10 s e aceita o quadro quando fica estavel dentro da tolerancia.
      await expect(cabecalho).toHaveScreenshot(`header-${tela.nome}-${tema}.png`, {
        ...TOLERANCIA,
        animations: 'disabled',
        caret: 'hide',
        mask: mascaras,
        timeout: 15_000,
      });
      await expect(navegacao).toHaveScreenshot(`nav-${tela.nome}-${tema}.png`, {
        ...TOLERANCIA,
        animations: 'disabled',
        caret: 'hide',
        mask: mascaras,
        timeout: 15_000,
      });
    });
  }
}
