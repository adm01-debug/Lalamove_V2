import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const banco = vi.hoisted(() => ({ teto: 150 }));
vi.mock('@/services/corridaAprovacoes', () => ({
  aprovarCorrida: vi.fn(),
  recusarCorrida: vi.fn(),
  listarAprovacoesDeCorrida: vi.fn(async () => []),
  lerTetoDaCorrida: vi.fn(async () => ({ valor: banco.teto, historico: [] })),
  definirTetoDaCorrida: vi.fn(async (valor: number) => (banco.teto = valor)),
  descricaoDoMotivo: (m: string) => m,
  formatarReais: (v: number) => `R$ ${v.toFixed(2)}`,
}));

import { definirTetoDaCorrida } from '@/services/corridaAprovacoes';
import { AprovacoesDeCorridaPage } from './AprovacoesDeCorridaPage';

describe('E407 - teto editavel em tela', () => {
  it('salva o novo teto (com virgula) e passa a mostra-lo', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(<QueryClientProvider client={client}><AprovacoesDeCorridaPage /></QueryClientProvider>);
    await screen.findByText('R$ 150.00');
    fireEvent.change(screen.getByLabelText('Novo teto (R$)'), { target: { value: '200,00' } });
    fireEvent.click(screen.getByRole('button', { name: 'Salvar teto' }));
    await waitFor(() => expect(definirTetoDaCorrida).toHaveBeenCalledWith(200, undefined));
    await screen.findByText('R$ 200.00');
  });
});
