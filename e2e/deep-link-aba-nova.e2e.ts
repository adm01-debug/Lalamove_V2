import { test, expect, type Page } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';
import { coletarErrosDeConsole, conferirSemErroDeConsole } from './helpers/console';

/**
 * Item 678 (UX-188, etapa 188): deep-link em aba nova.
 *
 * Cada rota abre direto pela URL num contexto limpo (nenhum historico anterior,
 * que e o caso em que a heuristica de `history.length` errava — N4) e precisa
 * entregar titulo, trilha com a pagina atual e o Voltar com destino de pai.
 * Uma rota por parametro de overlay/aba prova o link compartilhado do contrato
 * de query params (`docs/UX_QUERY_PARAMS.md`).
 */

interface RotaProfunda {
  rota: string;
  titulo: string;
  /** Trecho esperado na trilha (nome da tela na hierarquia). */
  trilha: string;
  /** Prefixo do destino do botao Voltar; ausente quando a rota e raiz do menu. */
  pai?: string;
}

const ROTAS: RotaProfunda[] = [
  { rota: '/reports/advanced', titulo: 'Relatórios Avançados', trilha: 'Relatórios', pai: '/reports' },
  { rota: '/alert-configurations', titulo: 'Configurações de Alertas', trilha: 'Alertas', pai: '/alerts' },
  { rota: '/notification-history?status=ALL', titulo: 'Histórico de Notificações', trilha: 'Alertas', pai: '/alerts' },
  { rota: '/delivery-metrics', titulo: 'Métricas de Entrega', trilha: 'Métricas', pai: '/metrics' },
  // As configuracoes de integracao (`/settings/*`, `/bitrix24`) exigem segundo
  // fator: sem MFA a guarda manda para a verificacao, entao o deep-link testado
  // aqui e o de lista/filtro e o de aba, que nao tem sobreposicao de prefixo.
  // Item 614: `/drivers` e `/incidents` sao a primeira tela da propria secao, em
  // URL plana — sem tela-pai nao ha trilha, e o Voltar usa a rota anterior.
  { rota: '/drivers?status=APPROVED', titulo: 'Motoristas', trilha: 'Motoristas' },
  { rota: '/incidents?status=OPEN', titulo: 'Incidentes', trilha: 'Incidentes' },
  { rota: '/reports?aba=distribution', titulo: 'Relatórios', trilha: 'Relatórios' },
  { rota: '/map-tools?aba=matrix', titulo: 'Ferramentas Mapa', trilha: 'Ferramentas Mapa' },
];

async function abrirEmAbaNova(page: Page, rota: string) {
  const abriu = await abrirFluxo(page, rota);
  exigirAcesso(abriu);
}

test.describe('Deep-link em aba nova (etapa 188)', () => {
  for (const caso of ROTAS) {
    test(`${caso.rota} abre direto com titulo, trilha e Voltar`, async ({ page }) => {
      const erros = coletarErrosDeConsole(page);
      await abrirEmAbaNova(page, caso.rota);

      const caminho = caso.rota.split('?')[0];
      await expect(page).toHaveURL(new RegExp(caminho.replace(/\//g, '\\/')), { timeout: 30_000 });
      await expect(page.locator('[data-titulo-da-rota]')).toHaveText(caso.titulo, { timeout: 30_000 });

      const trilha = page.locator('nav[aria-label="Navegação estrutural"]:visible');
      // O Voltar do cabecalho e um `<Link>` (ancora estilizada como botao), nao
      // um `<button>` — e o cartao de erro do guard (que tem um `<button>`
      // "Voltar para ...") precisa estar ausente para o teste nao passar por ele.
      const voltar = page.getByRole('link', { name: /^Voltar para/ }).first();
      if (!caso.pai) {
        // Tela raiz da hierarquia: nao ha de onde "voltar" nem trilha de pai.
        await expect(trilha).toHaveCount(0, { timeout: 10_000 });
        await expect(voltar).toHaveCount(0);
      } else {
        await expect(trilha).toHaveCount(1, { timeout: 20_000 });
        await expect(trilha.getByText(caso.trilha, { exact: false }).first()).toBeVisible();
        // Em aba nova nao ha historico anterior: o destino vem da hierarquia.
        await expect(voltar).toBeVisible({ timeout: 15_000 });
        await voltar.click();
        await expect(page).toHaveURL(new RegExp(`${caso.pai.replace(/\//g, '\\/')}$`), { timeout: 20_000 });
      }
      await expect(page.getByText('A tela demorou para carregar')).toHaveCount(0);

      conferirSemErroDeConsole(erros);
    });
  }

  test('link de detalhe compartilhado abre o modal com filtro preservado', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/orders?status=DELIVERING&pedido=LAL-DEEPLINK-0001', {
      lalamove_orders: [
        {
          id: 'LAL-DEEPLINK-0001',
          status: 'DELIVERING',
          driver: { name: 'Motorista Fixture', phone: '(11) 90000-0000' },
          vehicle_type: 'MOTORCYCLE',
          total_cost: 39.9,
          currency: 'BRL',
          tags: [],
          share_link: null,
          created_at: '2026-12-10T09:00:00.000Z',
          updated_at: '2026-12-10T09:10:00.000Z',
        },
      ],
    });
    exigirAcesso(abriu);

    await expect(page.getByRole('dialog')).toBeVisible({ timeout: 30_000 });
    // O esqueleto de carregamento (`DialogSkeleton`) tambem e um dialog e nao
    // fecha com Esc: espera o modal real do pedido montar para o Esc valer.
    await expect(page.locator('[role="dialog"][aria-busy="true"]')).toHaveCount(0, { timeout: 30_000 });
    await expect(
      page.getByRole('dialog').getByRole('button', { name: 'Fechar', exact: true }),
    ).toBeVisible({ timeout: 30_000 });
    await expect(page).toHaveURL(/pedido=LAL-DEEPLINK-0001/, { timeout: 15_000 });
    await expect(page).toHaveURL(/status=DELIVERING/, { timeout: 15_000 });

    // Fechar (etapa 150) limpa so o parametro do overlay: o filtro fica.
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0, { timeout: 15_000 });
    await expect(page).not.toHaveURL(/pedido=/, { timeout: 15_000 });
    await expect(page).toHaveURL(/status=DELIVERING/, { timeout: 15_000 });
  });
});
