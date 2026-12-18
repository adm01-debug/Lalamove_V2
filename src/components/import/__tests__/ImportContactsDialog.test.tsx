import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, fireEvent, waitFor, screen } from '@testing-library/react';
import { ImportContactsDialog } from '@/components/contacts/ImportContactsDialog';

const upsertContact = vi.fn().mockResolvedValue({});

vi.mock('@/hooks/useContacts', () => ({
  useContacts: () => ({ upsertContact }),
}));

const lerCsv = vi.fn();
vi.mock('@/components/import/csvImportUtil', async () => {
  const real = await vi.importActual<typeof import('@/components/import/csvImportUtil')>(
    '@/components/import/csvImportUtil',
  );
  return { ...real, lerCsv: (...args: unknown[]) => lerCsv(...args) };
});

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() },
}));

function escolherArquivo() {
  const input = document.querySelector('input[type="file"]') as HTMLInputElement;
  const arquivo = new File(['nome,telefone'], 'contatos.csv', { type: 'text/csv' });
  Object.defineProperty(input, 'files', { value: [arquivo] });
  fireEvent.change(input);
}

describe('ImportContactsDialog', () => {
  beforeEach(() => {
    upsertContact.mockClear();
    lerCsv.mockReset();
  });

  it('mapeia colunas, separa linhas invalidas e importa somente as validas', async () => {
    lerCsv.mockResolvedValue({
      ok: true,
      headers: ['nome', 'telefone', 'endereco'],
      rows: [
        { nome: 'Ana', telefone: '(11) 98765-4321', endereco: 'Rua A, 1' },
        { nome: 'Sem telefone', telefone: '', endereco: '' },
      ],
    });
    render(<ImportContactsDialog open onOpenChange={() => {}} />);

    escolherArquivo();
    fireEvent.click(await screen.findByRole('button', { name: 'Conferir' }));

    expect(await screen.findByText(/1 linha com problema/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Importar 1 contato/ }));

    await waitFor(() =>
      expect(upsertContact).toHaveBeenCalledWith({
        name: 'Ana',
        phoneE164: '+5511987654321',
        address: 'Rua A, 1',
        kind: 'both',
      }),
    );
    expect(await screen.findByText('Resultado da importação')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Nova importação' })).toBeTruthy();
  });

  it('mostra a trilha de etapas do assistente', () => {
    render(<ImportContactsDialog open onOpenChange={() => {}} />);
    expect(screen.getByRole('list', { name: 'Etapas: Importar contatos via CSV' })).toBeTruthy();
    const passoAtual = document.querySelector('[aria-current="step"]');
    expect(passoAtual?.textContent).toContain('Arquivo');
  });
});
