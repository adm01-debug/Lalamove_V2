import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { CepQuickFill } from '@/components/orders/CepQuickFill';

// Etapa 239: o CepQuickFill escreve o endereco direto no formulario, sem passar
// pelo onChange do AddressAutocomplete — que e o unico lugar onde a coordenada
// antiga era limpa. O NewOrderDialog agora limpa o ponto dentro do onResolved.
// Este teste garante o contrato: achar o CEP sempre dispara onResolved com um
// endereco NOVO, e digitar o numero dispara de novo, para a coordenada velha
// nunca sobreviver a troca de endereco.
const lookupCep = vi.fn();

vi.mock('@/lib/cep', async () => {
  const actual = await vi.importActual<typeof import('@/lib/cep')>('@/lib/cep');
  return { ...actual, lookupCep: (...args: unknown[]) => lookupCep(...args) };
});

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const viaCep = {
  cep: '01001000',
  logradouro: 'Praca da Se',
  bairro: 'Se',
  cidade: 'Sao Paulo',
  uf: 'SP',
  formatted: 'Praca da Se, Se, Sao Paulo - SP, 01001-000',
};

describe('CepQuickFill onResolved (etapa 239)', () => {
  beforeEach(() => {
    lookupCep.mockReset();
    lookupCep.mockResolvedValue(viaCep);
  });

  it('dispara onResolved ao localizar o CEP para o formulario poder limpar a coordenada antiga', async () => {
    const onResolved = vi.fn();
    render(<CepQuickFill label="CEP da coleta" onResolved={onResolved} />);

    fireEvent.change(screen.getByPlaceholderText('00000-000'), { target: { value: '01001000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar endereço por CEP' }));

    await waitFor(() => expect(onResolved).toHaveBeenCalled());
    expect(onResolved.mock.calls[0][0]).toBe(viaCep.formatted);
  });

  it('dispara onResolved de novo ao digitar o numero depois do CEP', async () => {
    const onResolved = vi.fn();
    render(<CepQuickFill label="CEP da entrega" onResolved={onResolved} />);

    fireEvent.change(screen.getByPlaceholderText('00000-000'), { target: { value: '01001000' } });
    fireEvent.click(screen.getByRole('button', { name: 'Buscar endereço por CEP' }));
    await waitFor(() => expect(onResolved).toHaveBeenCalledTimes(1));

    fireEvent.change(screen.getByPlaceholderText('123'), { target: { value: '100' } });
    await waitFor(() => expect(onResolved).toHaveBeenCalledTimes(2));
    expect(onResolved.mock.calls[1][0]).toContain('100');
  });
});
