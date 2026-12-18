import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Item 640 (UX-095): consistencia do cabecalho em 12 telas de niveis diferentes.
 *
 * Para cada rota confere:
 *  - exatamente um <h1> na tela e com o mesmo texto do cabecalho;
 *  - o Voltar aparece so quando a rota tem pai declarado no route-config;
 *  - a acao primaria (quando existe) fica no mesmo container: a faixa de acoes
 *    do cabecalho (`header-acoes-da-pagina`).
 */
test.describe.configure({ timeout: 60_000 });

const AMOSTRA = [
  { path: '/orders', label: 'Pedidos', temPai: false },
  { path: '/drivers', label: 'Motoristas', temPai: false },
  { path: '/approvals', label: 'Aprovações', temPai: false },
  { path: '/alerts', label: 'Alertas', temPai: false },
  { path: '/incidents', label: 'Incidentes', temPai: false },
  { path: '/reports', label: 'Relatórios', temPai: false },
  { path: '/reports/advanced', label: 'Relatórios Avançados', temPai: true },
  { path: '/settings/lalamove', label: 'Lalamove API', temPai: true },
  { path: '/settings/maps', label: 'Provedores de Mapa', temPai: true },
  { path: '/security', label: 'Central Segurança', temPai: false },
  { path: '/roles', label: 'Papéis', temPai: false },
  { path: '/system-health', label: 'Saúde do Sistema', temPai: false },
] as const;

for (const rota of AMOSTRA) {
  test(`cabecalho consistente em ${rota.path}`, async ({ page }) => {
    const abriu = await abrirFluxo(page, rota.path);
    exigirAcesso(abriu);

    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveCount(1, { timeout: 30_000 });
    await expect(h1).toHaveText(rota.label);

    const cabecalho = page.locator('[data-titulo-da-rota]');
    await expect(cabecalho).toHaveText(rota.label);

    const voltar = page.getByRole('button', { name: /^Voltar para / });
    if (rota.temPai) {
      await expect(voltar).toHaveCount(1);
    } else {
      await expect(voltar).toHaveCount(0);
    }

    // A acao primaria, quando a tela declara uma, mora na faixa do cabecalho.
    const faixa = page.locator('[data-testid="header-acoes-da-pagina"]');
    if ((await faixa.count()) > 0) {
      await expect(faixa.getByRole('button')).not.toHaveCount(0);
    }
  });
}
