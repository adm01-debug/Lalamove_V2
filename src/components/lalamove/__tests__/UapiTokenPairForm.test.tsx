import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { UapiTokenPairForm } from '@/components/lalamove/UapiTokenPairForm';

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
    expect(screen.getByRole('button', { name: 'Atualizar Token' })).toBeDisabled();
  });

  it('libera o envio quando os dois tokens estao preenchidos', () => {
    const { onSubmit } = setup({ accessToken: 'abc', refreshToken: 'def' });
    const button = screen.getByRole('button', { name: 'Atualizar Token' });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('toggle de visibilidade mostra os dois campos', () => {
    setup({ accessToken: 'abc', refreshToken: 'def' });
    const access = screen.getByPlaceholderText('Cole o token aqui...');
    const refresh = screen.getByPlaceholderText('Cole o refresh token aqui...');
    expect(access).toHaveAttribute('type', 'password');
    expect(refresh).toHaveAttribute('type', 'password');

    fireEvent.click(screen.getByRole('button', { name: 'Mostrar token' }));

    expect(screen.getByPlaceholderText('Cole o token aqui...')).toHaveAttribute('type', 'text');
    expect(screen.getByPlaceholderText('Cole o refresh token aqui...')).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ocultar token' })).toBeInTheDocument();
  });

  it('mostra o label de progresso enquanto salva', () => {
    setup({ accessToken: 'abc', refreshToken: 'def', isPending: true, pendingLabel: 'Atualizando...' });
    expect(screen.getByRole('button', { name: /Atualizando/ })).toBeDisabled();
  });
});
