import { test, expect } from '@playwright/test';
import { ensureSignedOut } from './helpers/auth';

/**
 * Fluxo de recuperação/redefinição de senha.
 *
 * Cobertura de segurança e conformidade:
 *  - A página /reset-password NÃO deve permitir a troca de senha sem uma sessão
 *    válida de recuperação (proteção contra reset não autorizado).
 *  - O formulário de recuperação valida o e-mail no cliente antes de qualquer
 *    chamada ao backend.
 *  - A resposta de "solicitação enviada" não revela se o e-mail existe
 *    (enumeration protection) — a mensagem é genérica.
 */

test.describe('Fluxo de reset de senha', () => {
  test.beforeEach(async ({ page }) => {
    await ensureSignedOut(page);
  });

  test('exibe formulário de recuperação e valida e-mail no cliente', async ({ page }) => {
    await page.goto('/forgot-password');

    await expect(page.getByRole('heading', { name: 'Recuperação de senha' })).toBeVisible();
    const emailInput = page.locator('#email');
    await expect(emailInput).toBeVisible();

    // E-mail inválido: a validação de cliente (nativa + Zod) impede o envio
    // e o usuário permanece na página de recuperação.
    await emailInput.fill('nao-e-um-email');
    await page.getByRole('button', { name: /Enviar link de recuperação/i }).click();

    const isInvalid = await emailInput.evaluate(
      (el: HTMLInputElement) => !el.checkValidity(),
    );
    expect(isInvalid).toBe(true);
    await expect(page).toHaveURL(/\/forgot-password/);
  });

  test('confirmação de envio não revela existência da conta', async ({ page }) => {
    await page.route('**/auth/v1/recover**', (route) =>
      route.fulfill({ status: 200, contentType: 'application/json', body: '{}' }),
    );
    await page.goto('/forgot-password');

    // Etapa 134 (M-055): a resposta do Auth e interceptada. Sem isso a CI batia no
    // `/auth/v1/recover` real: cada execucao consumia cota de envio de e-mail do
    // projeto e o teste ficava vermelho por limite/instabilidade do fornecedor, nao
    // por defeito do app. O que este teste promete e o texto generico da tela.
    await page.locator('#email').fill('usuario-inexistente@example.com');
    await page.getByRole('button', { name: /Enviar link de recuperação/i }).click();

    // Mensagem genérica ("Se existir uma conta...") — não confirma nem nega o e-mail.
    await expect(page.getByText(/Se existir uma conta/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Se existir uma conta/i)).toContainText('usuario-inexistente@example.com');
  });

  test('bloqueia troca de senha sem sessão de recuperação válida', async ({ page }) => {
    await page.goto('/reset-password');

    // Sem sessão de recuperação, o app deve mostrar o estado de link inválido...
    await expect(page.getByText('Link Inválido ou Expirado')).toBeVisible({ timeout: 15_000 });
    // ...e NÃO deve renderizar o formulário de nova senha.
    await expect(page.locator('#password')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /Solicitar novo link/i })).toBeVisible();
  });

  test('link inválido redireciona para solicitar novo link', async ({ page }) => {
    await page.goto('/reset-password');
    await page.getByRole('button', { name: /Solicitar novo link/i }).click();
    await expect(page).toHaveURL(/\/forgot-password/);
  });

  // Etapa 134 (M-055): o outro lado do caminho. Se o envio falhar, a tela precisa
  // avisar o usuario em vez de dizer que o e-mail saiu - antes so o caminho feliz
  // era exercitado.
  test('falha no envio mostra erro e nao a mensagem de sucesso', async ({ page }) => {
    await page.route('**/auth/v1/recover**', (route) =>
      route.fulfill({
        status: 429,
        contentType: 'application/json',
        body: JSON.stringify({ code: 429, msg: 'email rate limit exceeded' }),
      }),
    );
    await page.goto('/forgot-password');

    await page.locator('#email').fill('usuario-inexistente@example.com');
    await page.getByRole('button', { name: /Enviar link de recupera..o/i }).click();

    await expect(page.getByText(/Erro ao enviar email de recupera..o/i)).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText(/Se existir uma conta/i)).toHaveCount(0);
  });
});
