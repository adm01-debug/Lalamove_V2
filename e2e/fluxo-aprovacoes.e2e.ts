import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Fluxo de negócio — aprovação de motorista (etapa 186).
 *
 * A tela de aprovações lista os motoristas aguardando liberação. O botão
 * "Aprovar" só é clicado se existir pendente; caso contrário o teste apenas
 * confirma o estado vazio. Nenhuma decisão é enviada: aprovar um motorista
 * libera o acesso dele ao sistema.
 */
test.describe('Fluxo de negócio — aprovações de motorista', () => {
  test('lista de aprovações expõe decisão para motorista pendente ou estado vazio', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/approvals');
    exigirAcesso(abriu);

    const pendentes = page.getByRole('tab', { name: 'Pendentes' });
    await expect(pendentes).toBeVisible({ timeout: 20_000 });

    const aprovar = page.getByRole('button', { name: 'Aprovar' }).first();
    if ((await aprovar.count()) === 0) {
      await expect(page.getByText('Nenhuma aprovação pendente')).toBeVisible({ timeout: 20_000 });
      return;
    }

    // Motorista pendente: as ações existem e nenhuma é disparada.
    await expect(aprovar).toBeEnabled();
    await expect(page.getByRole('button', { name: 'Rejeitar' }).first()).toBeEnabled();

    await page.getByRole('tab', { name: 'Histórico' }).click();
    await expect(page.getByText(/Nenhum histórico|aprovado|rejeitado/i).first()).toBeVisible({ timeout: 20_000 });
  });
});
