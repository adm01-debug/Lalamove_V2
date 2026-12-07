import { test, expect } from '@playwright/test';
import { abrirFluxo, exigirAcesso } from './helpers/fluxo';

/**
 * Fluxo de negócio — configuração de alerta (etapa 186).
 *
 * Abre o formulário de nova configuração, confirma que o botão "Criar" só libera
 * com o tipo escolhido e verifica que a tela aceita os dados dos canais. A
 * configuração não é salva: criar alerta real dispara notificação para o time.
 */
test.describe('Fluxo de negócio — configuração de alerta', () => {
  test('nova configuração de alerta exige tipo antes de criar', async ({ page }) => {
    const abriu = await abrirFluxo(page, '/alert-configurations');
    exigirAcesso(abriu);

    const nova = page.getByRole('button', { name: /Nova config\./ });
    await expect(nova).toBeVisible({ timeout: 20_000 });
    test.skip(await nova.isDisabled(), 'Todos os tipos de alerta já estão configurados neste ambiente.');
    await nova.click();

    const dialogo = page.getByRole('dialog');
    await expect(dialogo.getByText('Nova configuração de alerta')).toBeVisible();

    const criar = dialogo.getByRole('button', { name: 'Criar' });
    await expect(criar).toBeDisabled();

    await dialogo.getByRole('combobox').first().click();
    const opcao = page.getByRole('option').first();
    await expect(opcao).toBeVisible();
    await opcao.click();
    await expect(criar).toBeEnabled();

    // Campos dos canais ficam disponíveis para preenchimento.
    await expect(dialogo.getByPlaceholder('5511999999999')).toBeVisible();
    await expect(dialogo.getByPlaceholder('operacoes@empresa.com')).toBeVisible();

    await dialogo.getByRole('button', { name: 'Cancelar' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});
