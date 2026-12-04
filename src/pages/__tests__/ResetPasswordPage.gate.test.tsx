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

import ResetPasswordPage from '../ResetPasswordPage';

function renderPage() {
  return render(<MemoryRouter><ResetPasswordPage /></MemoryRouter>);
}

describe('ResetPasswordPage - gate de sessao (etapa 195)', () => {
  beforeEach(() => {
    listener.current = null;
    auth.updateUser.mockReset();
    window.history.replaceState(null, '', '/');
  });

  it('sessao comum logada NAO libera o formulario', async () => {
    renderPage();
    act(() => listener.current?.('SIGNED_IN'));
    expect((await screen.findAllByText(/Link Inv/i)).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Criar Nova Senha/i)).toBeNull();
  });

  it('PASSWORD_RECOVERY libera o formulario', async () => {
    renderPage();
    act(() => listener.current?.('PASSWORD_RECOVERY'));
    expect(screen.queryByText(/Link Inv/i)).toBeNull();
  });

  it('link com type=recovery no hash libera mesmo antes do evento chegar', () => {
    window.history.replaceState(null, '', '/reset-password#type=recovery&access_token=x');
    renderPage();
    expect(screen.queryByText(/Link Inv/i)).toBeNull();
  });
});
