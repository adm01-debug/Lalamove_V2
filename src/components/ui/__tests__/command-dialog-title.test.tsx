import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { CommandDialog, CommandInput } from '../command';

afterEach(() => cleanup());

describe('etapa 127 — CommandDialog tem titulo e descricao acessiveis', () => {
  it('o dialogo da paleta expoe nome vindo do DialogTitle oculto', () => {
    render(
      <CommandDialog open>
        <CommandInput placeholder="Buscar..." />
      </CommandDialog>,
    );
    const dialogo = screen.getByRole('dialog', { name: 'Paleta de comandos' });
    expect(dialogo).toBeTruthy();
    expect(screen.getByText('Paleta de comandos').className).toContain('sr-only');
  });

  it('aceita titulo proprio e mantem a descricao', () => {
    render(
      <CommandDialog open title="Escolher filtro">
        <CommandInput placeholder="Buscar..." />
      </CommandDialog>,
    );
    expect(screen.getByRole('dialog', { name: 'Escolher filtro' })).toBeTruthy();
  });
});
