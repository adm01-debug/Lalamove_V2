/**
 * WCAG 1.3.5 (Identify Input Purpose) e 4.1.2 (Name, Role, Value) nos tres
 * formularios de acesso.
 *
 * Dois defeitos distintos, no mesmo conjunto de arquivos:
 *
 * 1. Nenhum campo de identidade tinha `autocomplete` (grep dava 0 nos tres
 *    arquivos), entao nenhum gerenciador de senha preenchia: e-mail e senha
 *    digitados a mao em todo acesso. Atinge todo mundo, nao so leitor de tela.
 * 2. Os dois botoes de mostrar/ocultar senha do ResetPasswordPage nao tinham
 *    nome acessivel — o unico filho e um icone `aria-hidden`. O AuthPage ja
 *    fazia certo (AuthPage.tsx:251); so o fluxo de recuperacao ficou para tras.
 *    O ratchet `a11y-button-name-ratchet.mjs` nao pega: ele so olha
 *    `<Button size="icon">`, `<SelectTrigger>` e `<TabsTrigger>`.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const { auth, listener } = vi.hoisted(() => ({
  auth: { updateUser: vi.fn() },
  listener: { current: null as null | ((event: string) => void) },
}));

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    auth: {
      updateUser: auth.updateUser,
      onAuthStateChange: (cb: (event: string) => void) => {
        listener.current = cb;
        return { data: { subscription: { unsubscribe: vi.fn() } } };
      },
    },
  },
}));

describe('Formularios de acesso — preenchimento automatico e nome dos controles', () => {
  beforeEach(() => {
    listener.current = null;
    auth.updateUser.mockReset();
    window.history.replaceState(null, '', '/');
  });

  it('nova senha: os dois campos pedem senha nova ao gerenciador', async () => {
    const { default: ResetPasswordPage } = await import('../ResetPasswordPage');
    render(<MemoryRouter><ResetPasswordPage /></MemoryRouter>);
    act(() => listener.current?.('PASSWORD_RECOVERY'));

    const campos = document.querySelectorAll('input[type="password"]');
    expect(campos.length).toBe(2);
    campos.forEach((c) => expect(c.getAttribute('autocomplete')).toBe('new-password'));
  });

  it('nova senha: os dois botoes de mostrar/ocultar tem nome acessivel', async () => {
    const { default: ResetPasswordPage } = await import('../ResetPasswordPage');
    render(<MemoryRouter><ResetPasswordPage /></MemoryRouter>);
    act(() => listener.current?.('PASSWORD_RECOVERY'));

    // getByLabelText falha se o botao so tiver um icone aria-hidden dentro.
    expect(screen.getByLabelText('Mostrar senha')).toBeTruthy();
    expect(screen.getByLabelText('Mostrar confirmação de senha')).toBeTruthy();
  });

  it('login: e-mail e senha pedem preenchimento ao gerenciador', async () => {
    // Mesmos mocks de AuthPage.campos.test.tsx: a pagina puxa lockout, passkey
    // e OAuth no mount.
    vi.resetModules();
    vi.doMock('@/hooks/useAuth', () => ({
      useAuth: () => ({ user: null, loading: false, signIn: vi.fn() }),
    }));
    vi.doMock('@/hooks/useLoginLockout', () => ({
      useLoginLockout: () => ({
        lockoutStatus: { isLocked: false, remainingSeconds: 0, attemptCount: 0 },
        checkLockout: vi.fn().mockResolvedValue({ isLocked: false }),
        recordFailedAttempt: vi.fn(),
        clearAttempts: vi.fn(),
        formatRemainingTime: () => '0s',
      }),
    }));
    vi.doMock('@/components/auth/PasskeyLoginButton', () => ({ PasskeyLoginButton: () => null }));
    vi.doMock('@/integrations/lovable/index', () => ({
      lovable: { auth: { signInWithOAuth: vi.fn() } },
    }));
    vi.doMock('sonner', () => ({
      toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
    }));

    const { AuthPage } = await import('../AuthPage');
    render(<MemoryRouter><AuthPage /></MemoryRouter>);

    expect(document.querySelector('input[type="email"]')?.getAttribute('autocomplete')).toBe('email');
    expect(document.querySelector('input[type="password"]')?.getAttribute('autocomplete'))
      .toBe('current-password');
  });

  it('recuperacao de senha: o e-mail pede preenchimento de e-mail', async () => {
    const { default: ForgotPasswordPage } = await import('../ForgotPasswordPage');
    render(<MemoryRouter><ForgotPasswordPage /></MemoryRouter>);
    const email = document.querySelector('input[type="email"]');
    expect(email?.getAttribute('autocomplete')).toBe('email');
  });
});
