import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../dialog';

afterEach(() => cleanup());

function DialogLongo() {
  return (
    <Dialog open>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar template</DialogTitle>
          <DialogDescription>Formulario longo</DialogDescription>
        </DialogHeader>
        <div className="h-[200vh]">campos</div>
        <DialogFooter>
          <button type="button">Cancelar</button>
          <button type="button">Salvar</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('Dialog no celular (item 134)', () => {
  it('deixa margem lateral de 16px em vez de encostar nas bordas', () => {
    render(<DialogLongo />);
    const conteudo = screen.getByRole('dialog');
    expect(conteudo.className).toContain('w-[calc(100%-2rem)]');
    expect(conteudo.className).not.toMatch(/(^|\s)w-full(\s|$)/);
  });

  it('mantem o rodape de acoes visivel ao rolar o formulario', () => {
    render(<DialogLongo />);
    const rodape = screen.getByRole('button', { name: 'Salvar' }).parentElement!;
    expect(rodape.className).toContain('sticky');
    expect(rodape.className).toContain('bottom-0');
    expect(rodape.className).toContain('bg-background');
  });
});
