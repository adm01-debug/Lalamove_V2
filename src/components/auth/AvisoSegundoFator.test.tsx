import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

const estado = { precisaCadastrar: true };
vi.mock('@/hooks/useSegundoFatorObrigatorio', () => ({
  useSegundoFatorObrigatorio: () => estado,
}));

import { AvisoSegundoFator } from '@/components/auth/AvisoSegundoFator';

function renderAviso() {
  return render(
    <MemoryRouter>
      <AvisoSegundoFator />
    </MemoryRouter>,
  );
}

describe('AvisoSegundoFator', () => {
  it('leva quem falta cadastrar para /mfa-enroll', () => {
    estado.precisaCadastrar = true;
    renderAviso();
    expect(screen.getByText('Cadastre o segundo fator')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Cadastrar agora' })).toHaveAttribute(
      'href',
      '/mfa-enroll',
    );
  });

  it('some quando a pessoa ja tem fator ou a chave esta desligada', () => {
    estado.precisaCadastrar = false;
    renderAviso();
    expect(screen.queryByText('Cadastre o segundo fator')).not.toBeInTheDocument();
  });
});
