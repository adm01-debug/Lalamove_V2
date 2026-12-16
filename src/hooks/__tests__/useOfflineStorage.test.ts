import { describe, it, expect, beforeAll, beforeEach, afterEach, vi } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';
import { OfflineSyncManager, useOfflineStorage } from '@/hooks/useOfflineStorage';

type Request = {
  result?: unknown;
  onsuccess?: (() => void) | null;
  onerror?: ((error?: unknown) => void) | null;
  onupgradeneeded?: (() => void) | null;
};

type Rows = Map<string, unknown>;

/** Subconjunto do IndexedDB usado pelo hook, em memoria. */
const stores = new Map<string, Rows>();

function makeRequest(exec: () => unknown): Request {
  const request: Request = {};
  setTimeout(() => {
    try {
      request.result = exec();
      request.onsuccess?.();
    } catch (error) {
      request.onerror?.(error);
    }
  }, 0);
  return request;
}

const fakeDatabase = {
  objectStoreNames: { contains: (name: string) => stores.has(name) },
  createObjectStore: (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    return { createIndex: () => undefined };
  },
  transaction: (name: string) => ({
    objectStore: () => {
      const rows = stores.get(name) ?? new Map<string, unknown>();
      return {
        put: (value: Record<string, unknown>) =>
          makeRequest(() => {
            const key = String(value.id ?? value.key);
            rows.set(key, value);
            return key;
          }),
        get: (key: unknown) => makeRequest(() => rows.get(String(key))),
        getAll: () => makeRequest(() => Array.from(rows.values())),
        delete: (key: unknown) =>
          makeRequest(() => {
            rows.delete(String(key));
            return undefined;
          }),
        clear: () =>
          makeRequest(() => {
            rows.clear();
            return undefined;
          }),
      };
    },
  }),
};

const fakeIndexedDB = {
  open: () => {
    const request: Request = { result: fakeDatabase };
    setTimeout(() => {
      request.onupgradeneeded?.();
      request.onsuccess?.();
    }, 0);
    return request;
  },
};

beforeAll(() => {
  (globalThis as unknown as { indexedDB: unknown }).indexedDB = fakeIndexedDB;
});

beforeEach(() => {
  // O modulo guarda a conexao aberta: sem limpar os stores vivos, a primeira
  // transaction pega o banco velho e o IndexedDB responde TransactionInactiveError.
  stores.forEach((rows) => rows.clear());
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useOfflineStorage', () => {
  it('enfileira a decisao e devolve a fila', async () => {
    const { result } = renderHook(() => useOfflineStorage('pendingApprovals'));

    await act(async () => {
      await result.current.queueAction('approve', 'approval', 'apv-1', { driverId: 'drv-1' });
    });

    await waitFor(async () => {
      const fila = await result.current.getPendingActions();
      expect(fila).toHaveLength(1);
    });
    expect((await result.current.getPendingActions())[0]).toMatchObject({
      type: 'approve',
      entityId: 'apv-1',
    });
  });

  it('cacheia a lista para leitura sem sinal', async () => {
    const { result } = renderHook(() => useOfflineStorage('pendingApprovals'));

    await act(async () => {
      await result.current.cacheData([
        { id: 'apv-1', data: { id: 'apv-1', driverId: 'drv-1' } },
        { id: 'apv-2', data: { id: 'apv-2', driverId: 'drv-2' } },
      ]);
    });

    const cache = await result.current.getCachedData();
    expect(cache).toHaveLength(2);
    expect(await result.current.getCachedItem('apv-2')).toMatchObject({ driverId: 'drv-2' });
  });

  it('drena a fila quando a sincronizacao aceita a acao', async () => {
    const { result } = renderHook(() => useOfflineStorage('pendingApprovals'));
    await act(async () => {
      await result.current.queueAction('reject', 'approval', 'apv-9', {});
    });

    const enviadas: string[] = [];
    const manager = OfflineSyncManager.getInstance();
    await act(async () => {
      await manager.syncPendingActions(async (action) => {
        enviadas.push(action.entityId);
        return true;
      });
    });

    expect(enviadas).toEqual(['apv-9']);
    expect(await result.current.getPendingActions()).toHaveLength(0);
  });

  it('mantem na fila a acao que o servidor recusou, somando retentativa', async () => {
    const { result } = renderHook(() => useOfflineStorage('pendingApprovals'));
    await act(async () => {
      await result.current.queueAction('approve', 'approval', 'apv-3', {});
    });

    await act(async () => {
      await OfflineSyncManager.getInstance().syncPendingActions(async () => false);
    });

    const fila = await result.current.getPendingActions();
    expect(fila).toHaveLength(1);
    expect(fila[0].retries).toBe(1);
  });

  it('nao tenta sincronizar sem conexao', async () => {
    const { result } = renderHook(() => useOfflineStorage('pendingApprovals'));
    await act(async () => {
      await result.current.queueAction('approve', 'approval', 'apv-4', {});
    });

    const onLine = vi.spyOn(navigator, 'onLine', 'get').mockReturnValue(false);
    const enviar = vi.fn(async () => true);
    await act(async () => {
      await OfflineSyncManager.getInstance().syncPendingActions(enviar);
    });

    expect(enviar).not.toHaveBeenCalled();
    expect(await result.current.getPendingActions()).toHaveLength(1);
    onLine.mockRestore();
  });
});
