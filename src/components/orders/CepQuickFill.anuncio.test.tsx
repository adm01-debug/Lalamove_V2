/**
 * WCAG 4.1.3 (Status Messages) e 3.3.1 (Error Identification): o atalho de CEP
 * do Novo Pedido nao devolvia nada a quem usa leitor de tela. O erro existia na
 * tela, mas solto — sem `role` e sem ligacao com o campo. O endereco resolvido
 * aparecia em silencio, e junto com ele surgiam os campos Numero/Complemento.
 */
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const { lookupCep } = vi.hoisted(() => ({ lookupCep: vi.fn() }));
vi.mock('@/lib/cep', async (importarReal) => {
  const real = await importarReal<typeof import('@/lib/cep')>();
  return { ...real, lookupCep };
});

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }),
}));

import { CepQuickFill } from './CepQuickFill';

// lookupCep devolve o endereco direto e LANCA no erro (src/lib/cep.ts:66-68).
const endereco = {
  cep: '01001-000',
  logradouro: 'Praça da Sé',
  bairro: 'Sé',
  cidade: 'São Paulo',
  uf: 'SP',
  formatted: 'Praça da Sé, Sé, São Paulo - SP',
};

function digitar(valor: string) {
  const campo = document.querySelector('input[inputmode="numeric"]') as HTMLInputElement;
  fireEvent.change(campo, { target: { value: valor } });
  return campo;
}

// Sem beforeEach com mockReset de proposito: com ele, a rejeicao do primeiro
// teste vaza e o arquivo reprova mesmo com as asserco~es passando. Cada teste
// arma a propria implementacao, entao nao ha vazamento entre eles.
describe('CepQuickFill — retorno audivel da busca', () => {
  it('o erro e anunciado e fica ligado ao campo', async () => {
    lookupCep.mockImplementation(async () => {
      throw new Error('CEP não encontrado');
    });
    render(<CepQuickFill onResolved={vi.fn()} />);
    const campo = digitar('01001000');
    fireEvent.click(screen.getByLabelText('Buscar endereço por CEP'));

    const alerta = await screen.findByRole('alert');
    expect(alerta.textContent).toMatch(/não encontrado/i);
    // Ligado ao campo: sem isto o leitor de tela nao relaciona o erro ao CEP.
    expect(campo.getAttribute('aria-describedby')).toBe(alerta.id);
    expect(alerta.id).toBeTruthy();
  });

  it('sem erro, o campo nao aponta para descricao nenhuma', () => {
    render(<CepQuickFill onResolved={vi.fn()} />);
    const campo = digitar('01001000');
    expect(campo.getAttribute('aria-describedby')).toBeNull();
  });

  it('o endereco resolvido fica numa regiao viva e avisa o que falta', async () => {
    lookupCep.mockResolvedValue(endereco);
    render(<CepQuickFill onResolved={vi.fn()} />);
    digitar('01001000');
    fireEvent.click(screen.getByLabelText('Buscar endereço por CEP'));

    await waitFor(() => expect(screen.getByText(/Praça da Sé/)).toBeTruthy());
    const regiao = screen.getByText(/Praça da Sé/).closest('[aria-live]');
    expect(regiao).toBeTruthy();
    expect(regiao?.getAttribute('aria-live')).toBe('polite');
    expect(regiao?.textContent).toMatch(/Complete número e complemento/);
  });
});
