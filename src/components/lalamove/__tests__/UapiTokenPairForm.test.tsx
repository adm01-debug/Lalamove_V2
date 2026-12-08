import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { UapiTokenPairForm } from '@/components/lalamove/UapiTokenPairForm';

// O repo nao usa os matchers do jest-dom (so `expect().toBe()`/`getAttribute`): manter
// esse padrao evita o erro de tsc "Property 'toBeDisabled' does not exist on type 'Assertion'".
function botao(nome: RegExp | string): HTMLButtonElement {
  return screen.getByRole('button', { name: nome }) as HTMLButtonElement;
}

function setup(overrides: Partial<React.ComponentProps<typeof UapiTokenPairForm>> = {}) {
  const onSubmit = vi.fn();
  const onAccessTokenChange = vi.fn();
  const onRefreshTokenChange = vi.fn();
  render(
    <UapiTokenPairForm
      accessToken=""
      refreshToken=""
      onAccessTokenChange={onAccessTokenChange}
      onRefreshTokenChange={onRefreshTokenChange}
      onSubmit={onSubmit}
      isPending={false}
      submitLabel="Atualizar Token"
      {...overrides}
    />,
  );
  return { onSubmit, onAccessTokenChange, onRefreshTokenChange };
}

describe('UapiTokenPairForm (etapa 171)', () => {
  it('mantem o envio bloqueado enquanto falta um dos tokens', () => {
    setup();
    expect(botao('Atualizar Token').disabled).toBe(true);
  });

  it('libera o envio quando os dois tokens estao preenchidos', () => {
    const { onSubmit } = setup({ accessToken: 'abc', refreshToken: 'def' });
    const button = botao('Atualizar Token');
    expect(button.disabled).toBe(false);
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('toggle de visibilidade mostra os dois campos', () => {
    setup({ accessToken: 'abc', refreshToken: 'def' });
    const access = screen.getByPlaceholderText('Cole o token aqui...');
    const refresh = screen.getByPlaceholderText('Cole o refresh token aqui...');
    expect(access.getAttribute('type')).toBe('password');
    expect(refresh.getAttribute('type')).toBe('password');

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar token' }));

    expect(screen.getByPlaceholderText('Cole o token aqui...').getAttribute('type')).toBe('text');
    expect(screen.getByPlaceholderText('Cole o refresh token aqui...').getAttribute('type')).toBe('text');
    expect(botao('Ocultar token')).toBeTruthy();
  });

  it('mostra o label de progresso enquanto salva', () => {
    setup({ accessToken: 'abc', refreshToken: 'def', isPending: true, pendingLabel: 'Atualizando...' });
    expect(botao(/Atualizando/).disabled).toBe(true);
  });

  // Etapa 132: os dois tokens deixaram de ser campo so-com-placeholder e passaram
  // a ter rotulo associado e erro ligado ao campo.
  it('rotula os dois campos e liga o erro de validacao ao campo', () => {
    setup({ accessError: 'Access token nao pode ser vazio' });

    const access = screen.getByLabelText(/Access token/);
    const refresh = screen.getByLabelText(/Refresh token/);
    expect(access.getAttribute('aria-invalid')).toBe('true');
    expect(refresh.getAttribute('aria-invalid')).toBe('false');

    const errorId = access.getAttribute('aria-describedby');
    expect(document.getElementById(errorId as string)?.textContent).toBe(
      'Access token nao pode ser vazio',
    );
    expect(screen.getByRole('alert').textContent).toBe('Access token nao pode ser vazio');
  });
});
