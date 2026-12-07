import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import {
  useUndoableAction,
  useOptimisticUpdate,
  useOptimisticList,
  undoableToast,
} from '../undo-toast';

const toastMock = vi.hoisted(() => {
  const fn = Object.assign(vi.fn(), {
    success: vi.fn(),
    error: vi.fn(),
    dismiss: vi.fn(),
  });
  return fn;
});

vi.mock('sonner', () => ({ toast: toastMock }));

beforeEach(() => {
  vi.useFakeTimers();
  toastMock.mockClear();
  toastMock.success.mockClear();
  toastMock.error.mockClear();
  toastMock.dismiss.mockClear();
});

afterEach(() => {
  vi.useRealTimers();
});

describe('useUndoableAction', () => {
  it('executa a acao e expoe resultado e canUndo', async () => {
    const { result } = renderHook(() => useUndoableAction<number>());
    let retorno: number | null = null;
    await act(async () => {
      retorno = await result.current.execute({
        action: async () => 42,
        undo: async () => {},
        description: 'Alterou',
      });
    });
    expect(retorno).toBe(42);
    expect(result.current.isPending).toBe(false);
    expect(result.current.canUndo).toBe(true);
    expect(toastMock).toHaveBeenCalledTimes(1);
  });

  it('usa titulo customizado e duracao do toast', async () => {
    const { result } = renderHook(() => useUndoableAction<string>());
    await act(async () => {
      await result.current.execute(
        { action: async () => 'ok', undo: async () => {}, description: 'base' },
        { title: 'Pedido excluido', description: 'Pedido #1', duration: 3000 }
      );
    });
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1]).toMatchObject({ duration: 3000 });
  });

  it('limpa canUndo depois do timeout', async () => {
    const { result } = renderHook(() => useUndoableAction<number>());
    await act(async () => {
      await result.current.execute({
        action: async () => 1,
        undo: async () => {},
        description: 'x',
        undoTimeout: 1000,
      });
    });
    expect(result.current.canUndo).toBe(true);
    await act(async () => {
      vi.advanceTimersByTime(1100);
    });
    expect(result.current.canUndo).toBe(false);
  });

  it('registra erro quando a acao falha', async () => {
    const { result } = renderHook(() => useUndoableAction<number>());
    let retorno: number | null = 99;
    await act(async () => {
      retorno = await result.current.execute({
        action: async () => {
          throw new Error('falhou no servidor');
        },
        undo: async () => {},
        description: 'x',
      });
    });
    expect(retorno).toBeNull();
    expect(result.current.canUndo).toBe(false);
    expect(result.current.isPending).toBe(false);
    expect(toastMock.error).toHaveBeenCalled();
  });

  it('usa mensagem generica quando o erro nao e Error', async () => {
    const { result } = renderHook(() => useUndoableAction<number>());
    await act(async () => {
      await result.current.execute({
        action: async () => {
          throw 'string solta';
        },
        undo: async () => {},
        description: 'x',
      });
    });
    expect(toastMock.error).toHaveBeenCalledWith(
      'Erro ao executar ação',
      expect.objectContaining({ description: 'Tente novamente' })
    );
  });

  it('undoLastAction nao faz nada quando nao ha acao pendente', async () => {
    const { result } = renderHook(() => useUndoableAction<number>());
    await act(async () => {
      await result.current.undoLastAction();
    });
    expect(toastMock.success).not.toHaveBeenCalled();
  });

  it('undoLastAction desfaz a acao e anuncia sucesso', async () => {
    const undo = vi.fn(async () => {});
    const { result } = renderHook(() => useUndoableAction<number>());
    await act(async () => {
      await result.current.execute({ action: async () => 1, undo, description: 'x' });
    });
    await act(async () => {
      await result.current.undoLastAction();
    });
    expect(undo).toHaveBeenCalledTimes(1);
    expect(result.current.canUndo).toBe(false);
    expect(toastMock.success).toHaveBeenCalledWith('Ação desfeita!');
  });

  it('undoLastAction registra erro quando o undo falha', async () => {
    const { result } = renderHook(() => useUndoableAction<number>());
    await act(async () => {
      await result.current.execute({
        action: async () => 1,
        undo: async () => {
          throw new Error('nope');
        },
        description: 'x',
      });
    });
    await act(async () => {
      await result.current.undoLastAction();
    });
    expect(toastMock.error).toHaveBeenCalledWith('Erro ao desfazer');
  });
});

describe('useOptimisticUpdate', () => {
  it('confirma com os dados do servidor', async () => {
    const { result } = renderHook(() => useOptimisticUpdate({ n: 1 }));
    await act(async () => {
      await result.current.update({ n: 2 }, async () => ({ n: 3 }));
    });
    expect(result.current.data).toEqual({ n: 3 });
    expect(result.current.isPending).toBe(false);
    expect(result.current.error).toBeNull();
  });

  it('faz rollback quando o servidor falha', async () => {
    const { result } = renderHook(() => useOptimisticUpdate({ n: 1 }));
    await act(async () => {
      await expect(
        result.current.update({ n: 2 }, async () => {
          throw new Error('falha');
        })
      ).rejects.toThrow('falha');
    });
    expect(result.current.data).toEqual({ n: 1 });
    expect(result.current.error?.message).toBe('falha');
  });

  it('converte erro nao-Error em Error', async () => {
    const { result } = renderHook(() => useOptimisticUpdate({ n: 1 }));
    await act(async () => {
      await expect(
        result.current.update({ n: 2 }, async () => {
          throw 'x';
        })
      ).rejects.toBe('x');
    });
    expect(result.current.error?.message).toBe('Unknown error');
  });

  it('rollback manual volta ao valor anterior', async () => {
    const { result } = renderHook(() => useOptimisticUpdate({ n: 1 }));
    await act(async () => {
      result.current.rollback();
    });
    expect(result.current.data).toEqual({ n: 1 });
    expect(result.current.error).toBeNull();
  });

  it('setData troca o valor e limpa erro', async () => {
    const { result } = renderHook(() => useOptimisticUpdate({ n: 1 }));
    await act(async () => {
      result.current.setData({ n: 9 });
    });
    expect(result.current.data).toEqual({ n: 9 });
  });
});

describe('useOptimisticList', () => {
  it('adiciona item otimista e confirma com o do servidor', async () => {
    const { result } = renderHook(() => useOptimisticList([{ id: 'a' }]));
    await act(async () => {
      await result.current.addItem({ id: 'b' }, async () => ({ id: 'b-server' }));
    });
    expect(result.current.items).toEqual([{ id: 'a' }, { id: 'b-server' }]);
  });

  it('remove item existente', async () => {
    const { result } = renderHook(() => useOptimisticList([{ id: 'a' }, { id: 'b' }]));
    await act(async () => {
      await result.current.removeItem('a', async () => {});
    });
    expect(result.current.items).toEqual([{ id: 'b' }]);
  });

  it('ignora remocao de id inexistente', async () => {
    const serverRemove = vi.fn(async () => {});
    const { result } = renderHook(() => useOptimisticList([{ id: 'a' }]));
    await act(async () => {
      await result.current.removeItem('zzz', serverRemove);
    });
    expect(serverRemove).not.toHaveBeenCalled();
    expect(result.current.items).toEqual([{ id: 'a' }]);
  });

  it('atualiza item e confirma com o servidor', async () => {
    const { result } = renderHook(() => useOptimisticList([{ id: 'a', nome: 'Antigo' }]));
    await act(async () => {
      await result.current.updateItem('a', { nome: 'Novo' }, async () => ({ id: 'a', nome: 'Servidor' }));
    });
    expect(result.current.items).toEqual([{ id: 'a', nome: 'Servidor' }]);
  });

  it('setItems substitui a lista inteira', async () => {
    const { result } = renderHook(() => useOptimisticList([{ id: 'a' }]));
    await act(async () => {
      result.current.setItems([{ id: 'x' }, { id: 'y' }]);
    });
    expect(result.current.items).toEqual([{ id: 'x' }, { id: 'y' }]);
  });
});

describe('undoableToast', () => {
  it('mostra toast simples quando nao ha onUndo', () => {
    undoableToast.success('Salvo', { description: 'ok' });
    expect(toastMock.success).toHaveBeenCalledWith('Salvo', { description: 'ok' });
  });

  it('mostra toast com undo quando onUndo e informado', () => {
    undoableToast.success('Salvo', { onUndo: () => {}, duration: 2000 });
    expect(toastMock).toHaveBeenCalledTimes(1);
    expect(toastMock.mock.calls[0][1]).toMatchObject({ duration: 2000 });
  });

  it('delete e archive usam a duracao padrao', () => {
    undoableToast.delete('Pedido', () => {});
    expect(toastMock.mock.calls[0][1]).toMatchObject({ duration: 5000 });
    undoableToast.archive('Pedido', () => {}, 1000);
    expect(toastMock.mock.calls[1][1]).toMatchObject({ duration: 1000 });
  });
});
