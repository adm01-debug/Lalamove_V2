import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const h = vi.hoisted(() => ({
  lista: { data: [] as unknown[], isLoading: false, error: null as Error | null, refetch: vi.fn() },
  decidir: vi.fn(), definir: vi.fn(), admin: false, ligada: false, sucesso: vi.fn(), aviso: vi.fn(), erro: vi.fn(),
}));
vi.mock('@/hooks/useCorridasDoLoggi', () => ({
  useCorridasDoLoggi: () => h.lista,
  useDecidirCorrida: () => ({ mutateAsync: h.decidir, isPending: false }),
  useCorridaAutomatica: () => ({ data: { ligada: h.ligada, teto_sem_aprovacao: 150 }, definir: { mutateAsync: h.definir, isPending: false } }),
}));
vi.mock('@/hooks/usePermissions', () => ({ usePermissions: () => ({ isAdmin: () => h.admin }) }));
vi.mock('sonner', () => ({ toast: { success: h.sucesso, warning: h.aviso, error: h.erro } }));

import { CorridasDoLoggiPanel } from '@/components/lalamove/CorridasDoLoggiPanel';

const corrida = (muda = {}) => ({
  id: 'c1', loggi_corrida_id: 'L1', solicitada_em: '2026-12-29T10:00:00Z', situacao: 'aguardando', situacao_em: new Date().toISOString(),
  pendencias: [], motivo: null, preco: null, valor_maximo: 120, veiculo: 'moto', volumes: 2,
  paradas: [{ ordem: 1, papel: 'coleta', local_nome: 'Fornecedor', logradouro: 'Rua A', numero: '1', bairro: 'B', cidade: 'SP' }], ...muda,
});

describe('corridas pedidas pelo Loggi', () => {
  beforeEach(() => { vi.clearAllMocks(); Object.assign(h.lista, { data: [corrida()], isLoading: false, error: null }); h.admin = false; h.ligada = false; });

  it('so chama depois de confirmar, e diz o limite', async () => {
    h.decidir.mockResolvedValue({ situacao: 'chamada', preco: 48.9 });
    render(<CorridasDoLoggiPanel />);
    fireEvent.click(screen.getByRole('button', { name: 'Cotar e chamar' }));
    const caixa = await screen.findByRole('alertdialog');
    expect(caixa.textContent).toMatch(/120,00/);
    expect(h.decidir).not.toHaveBeenCalled();
    fireEvent.click(within(caixa).getByRole('button', { name: 'Chamar' }));
    await waitFor(() => expect(h.sucesso).toHaveBeenCalledWith(expect.stringMatching(/Corrida chamada por.*48,90/)));
    expect(h.decidir).toHaveBeenCalledWith({ corridaId: 'c1', decisao: 'chamar' });
  });

  it('sem veiculo nao oferece chamar, so devolver, e explica', () => {
    h.lista.data = [corrida({ situacao: 'conferir', pendencias: ['sem_veiculo'] })];
    render(<CorridasDoLoggiPanel />);
    expect(screen.queryByRole('button', { name: 'Cotar e chamar' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Devolver ao Loggi' })).toBeTruthy();
    expect(screen.getByText('O Loggi não disse o veículo.')).toBeTruthy();
  });

  it('chamada em andamento nao tem botao; parada ha mais de 10 minutos pode ser devolvida', () => {
    h.lista.data = [corrida({ situacao: 'chamando' })];
    const { rerender } = render(<CorridasDoLoggiPanel />);
    expect(screen.queryAllByRole('button')).toHaveLength(0);
    h.lista.data = [corrida({ situacao: 'chamando', motivo: 'sem_resposta_da_chamada', situacao_em: new Date(Date.now() - 11 * 60_000).toISOString() })];
    rerender(<CorridasDoLoggiPanel />);
    expect(screen.getAllByRole('button').map((b) => b.textContent)).toEqual(['Devolver ao Loggi']);
  });

  it('a chave aparece so para administrador; recusa vira mensagem', async () => {
    const { rerender } = render(<CorridasDoLoggiPanel />);
    expect(screen.queryByRole('switch')).toBeNull();
    h.admin = true; h.definir.mockRejectedValue(new Error('42501'));
    rerender(<CorridasDoLoggiPanel />);
    fireEvent.click(screen.getByRole('switch'));
    await waitFor(() => expect(h.erro).toHaveBeenCalledWith('Só administrador com o segundo fator muda esta chave.'));
  });

  it('falha de leitura nao vira lista vazia', () => {
    Object.assign(h.lista, { data: undefined, error: new Error('x') });
    render(<CorridasDoLoggiPanel />);
    expect(screen.queryByText('Nenhuma corrida pedida pelo Loggi.')).toBeNull();
    expect(screen.getByText(/Não foi possível carregar/)).toBeTruthy();
  });
});
