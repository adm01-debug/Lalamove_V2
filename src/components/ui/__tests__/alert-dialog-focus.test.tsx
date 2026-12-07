import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useState } from 'react';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '../alert-dialog';

afterEach(() => cleanup());

function ListaComExclusao({ onDelete = () => {} }: { onDelete?: () => void }) {
  const [itens, setItens] = useState(['Item unico']);
  return (
    <main>
      <h1>Meus itens</h1>
      {itens.map((item) => (
        <AlertDialog key={item}>
          <AlertDialogTrigger asChild>
            <button type="button">Excluir {item}</button>
          </AlertDialogTrigger>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Excluir {item}?</AlertDialogTitle>
            </AlertDialogHeader>
            <AlertDialogFooter>
              <AlertDialogCancel>Cancelar</AlertDialogCancel>
              <AlertDialogAction
                onClick={() => {
                  onDelete();
                  setItens([]);
                }}
              >
                Excluir
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>
      ))}
      {itens.length === 0 && <p>Lista vazia</p>}
    </main>
  );
}

describe('etapa 127 — foco depois de excluir o item que abriu o dialogo', () => {
  it('quando o gatilho some, o foco vai para o titulo da pagina', async () => {
    render(<ListaComExclusao />);
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Item unico' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(screen.getByText('Lista vazia')).toBeTruthy());
    await waitFor(() => expect(document.activeElement?.textContent).toBe('Meus itens'));
  });

  it('com o gatilho presente o foco volta para ele (comportamento do Radix preservado)', async () => {
    const onDelete = vi.fn();
    render(<ListaComExclusao onDelete={onDelete} />);
    const gatilho = screen.getByRole('button', { name: 'Excluir Item unico' });
    fireEvent.click(gatilho);
    fireEvent.click(await screen.findByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(document.activeElement).toBe(gatilho));
  });
});
