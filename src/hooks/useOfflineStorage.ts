import { logger } from '@/utils/logger';
import { useCallback, useEffect, useState } from 'react';

/**
 * Camada offline-first do app: cache das listas que o operador precisa ver sem
 * sinal (aprovacoes, alertas, motoristas, pedidos), fila de mutacoes pendentes e
 * um gerenciador que drena a fila quando a conexao volta.
 *
 * Sem dependencia externa: usa o IndexedDB nativo. Onde ele nao existe (testes em
 * jsdom, SSR), as operacoes viram no-op com log em debug — o app segue online.
 */

interface OfflineItem {
  id: string;
  data: unknown;
  timestamp: number;
  synced: boolean;
}

export interface PendingAction {
  id: string;
  type: 'approve' | 'reject' | 'dismiss' | 'update';
  entityType: 'approval' | 'alert' | 'driver' | 'order';
  entityId: string;
  payload: unknown;
  timestamp: number;
  retries: number;
}

interface Setting {
  key: string;
  value: unknown;
  timestamp: number;
}

const DB_NAME = 'lalamove-offline-db';
const DB_VERSION = 1;

type StoreName =
  | 'pendingApprovals'
  | 'alerts'
  | 'drivers'
  | 'orders'
  | 'pendingActions'
  | 'settings';

const SYNCED_INDEX_STORES: StoreName[] = ['pendingApprovals', 'alerts', 'drivers', 'orders'];

let dbPromise: Promise<IDBDatabase> | null = null;

function openDatabase(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB indisponivel neste ambiente'));
      return;
    }

    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of SYNCED_INDEX_STORES) {
        if (!db.objectStoreNames.contains(name)) {
          db.createObjectStore(name, { keyPath: 'id' }).createIndex('by-synced', 'synced');
        }
      }
      if (!db.objectStoreNames.contains('pendingActions')) {
        db.createObjectStore('pendingActions', { keyPath: 'id' }).createIndex('by-type', 'type');
      }
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'key' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha ao abrir o banco offline'));
  });

  return dbPromise;
}

function wrapRequest<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('Falha no IndexedDB'));
  });
}

async function withStore<T>(
  storeName: StoreName,
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest | null
): Promise<T | undefined> {
  const db = await openDatabase();
  const tx = db.transaction(storeName, mode);
  const request = run(tx.objectStore(storeName));
  if (!request) return undefined;
  return wrapRequest(request) as Promise<T>;
}

async function safe<T>(operation: string, run: () => Promise<T>): Promise<T | undefined> {
  try {
    return await run();
  } catch (error) {
    logger.debug(`offline: ${operation} ignorado`, { error });
    return undefined;
  }
}

const putItem = (store: StoreName, value: unknown) =>
  withStore<IDBValidKey>(store, 'readwrite', (s) => s.put(value));

const getItem = <T,>(store: StoreName, key: IDBValidKey) =>
  withStore<T>(store, 'readonly', (s) => s.get(key));

// s.getAll() devolve array: o tipo do store tem de ser T[] (com T o retorno virava
// `T | undefined` e `items.map` nao existia).
const getAllItems = <T,>(store: StoreName) =>
  withStore<T[]>(store, 'readonly', (s) => s.getAll());

const deleteItem = (store: StoreName, key: IDBValidKey) =>
  withStore<undefined>(store, 'readwrite', (s) => s.delete(key));

const clearStore = (store: StoreName) =>
  withStore<undefined>(store, 'readwrite', (s) => s.clear());

export function useOfflineStorage<T>(storeName: 'pendingApprovals' | 'alerts' | 'drivers' | 'orders') {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator === 'undefined' ? true : navigator.onLine
  );
  const [pendingSync, setPendingSync] = useState(0);

  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const cacheData = useCallback(
    async (items: { id: string; data: T }[]) => {
      await safe('cacheData', async () => {
        for (const item of items) {
          await putItem(storeName, {
            id: item.id,
            data: item.data,
            timestamp: Date.now(),
            synced: true,
          } satisfies OfflineItem);
        }
      });
    },
    [storeName]
  );

  const getCachedData = useCallback(async (): Promise<T[]> => {
    const items = await safe('getCachedData', () => getAllItems<OfflineItem>(storeName));
    return (items ?? []).map((item) => item.data as T);
  }, [storeName]);

  const getCachedItem = useCallback(
    async (id: string): Promise<T | undefined> => {
      const item = await safe('getCachedItem', () => getItem<OfflineItem>(storeName, id));
      return item?.data as T | undefined;
    },
    [storeName]
  );

  const queueAction = useCallback(
    async (
      type: PendingAction['type'],
      entityType: PendingAction['entityType'],
      entityId: string,
      payload: unknown
    ): Promise<string> => {
      const id = `${type}-${entityId}-${Date.now()}`;
      const gravada = await safe('queueAction', () =>
        putItem('pendingActions', {
          id,
          type,
          entityType,
          entityId,
          payload,
          timestamp: Date.now(),
          retries: 0,
        } satisfies PendingAction)
      );
      // Sem IndexedDB a acao nao foi persistida: nao anuncia fila que nunca vai sair.
      if (gravada != null) setPendingSync((prev) => prev + 1);
      return id;
    },
    []
  );

  const getPendingActions = useCallback(async (): Promise<PendingAction[]> => {
    const actions = await safe('getPendingActions', () => getAllItems<PendingAction>('pendingActions'));
    return actions ?? [];
  }, []);

  const removePendingAction = useCallback(async (id: string) => {
    await safe('removePendingAction', () => deleteItem('pendingActions', id));
    setPendingSync((prev) => Math.max(0, prev - 1));
  }, []);

  const clearCache = useCallback(async () => {
    await safe('clearCache', () => clearStore(storeName));
  }, [storeName]);

  useEffect(() => {
    getPendingActions().then((actions) => setPendingSync(actions.length));
  }, [getPendingActions]);

  return {
    isOnline,
    pendingSync,
    cacheData,
    getCachedData,
    getCachedItem,
    queueAction,
    getPendingActions,
    removePendingAction,
    clearCache,
  };
}

export function useOfflineSettings() {
  const getSetting = useCallback(async <T,>(key: string, defaultValue: T): Promise<T> => {
    const item = await safe('getSetting', () => getItem<Setting>('settings', key));
    return (item?.value as T) ?? defaultValue;
  }, []);

  const setSetting = useCallback(async <T,>(key: string, value: T) => {
    await safe('setSetting', () =>
      putItem('settings', { key, value, timestamp: Date.now() } satisfies Setting)
    );
  }, []);

  return { getSetting, setSetting };
}

export type OfflineSyncStatus = 'syncing' | 'synced' | 'error';

export interface SyncableAction {
  type: PendingAction['type'];
  entityType: PendingAction['entityType'];
  entityId: string;
  payload: unknown;
}

export class OfflineSyncManager {
  private static instance: OfflineSyncManager;
  private syncInProgress = false;
  private listeners: Set<(status: OfflineSyncStatus) => void> = new Set();

  static getInstance(): OfflineSyncManager {
    if (!OfflineSyncManager.instance) {
      OfflineSyncManager.instance = new OfflineSyncManager();
    }
    return OfflineSyncManager.instance;
  }

  /**
   * Grava uma acao na fila unica (`pendingActions` no IndexedDB).
   * DT-28: antes existia uma segunda fila em `caches.open('pending-actions')`
   * no service worker que nenhum dreno lia. Canal unico agora.
   */
  async enqueue(action: SyncableAction): Promise<boolean> {
    const gravada = await safe('enqueue', () =>
      putItem('pendingActions', {
        ...action,
        id: `${action.type}-${action.entityId}-${Date.now()}`,
        timestamp: Date.now(),
        retries: 0,
      } satisfies PendingAction)
    );
    return gravada != null;
  }

  addListener(listener: (status: OfflineSyncStatus) => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify(status: OfflineSyncStatus) {
    this.listeners.forEach((listener) => listener(status));
  }

  /** Drena a fila. `onSynced` recebe o numero de acoes enviadas com sucesso. */
  async syncPendingActions(
    syncFn: (action: SyncableAction) => Promise<boolean>,
    onSynced?: (count: number) => void
  ) {
    if (this.syncInProgress || (typeof navigator !== 'undefined' && !navigator.onLine)) return;

    this.syncInProgress = true;
    this.notify('syncing');

    let synced = 0;
    try {
      const pendingActions = (await safe('syncPendingActions', () =>
        getAllItems<PendingAction>('pendingActions')
      )) ?? [];

      for (const action of pendingActions) {
        try {
          const success = await syncFn({
            type: action.type,
            entityType: action.entityType,
            entityId: action.entityId,
            payload: action.payload,
          });

          if (success) {
            synced += 1;
            await safe('removeSynced', () => deleteItem('pendingActions', action.id));
          } else {
            await safe('retryCount', () =>
              putItem('pendingActions', { ...action, retries: action.retries + 1 })
            );
          }
        } catch (error) {
          logger.error('offline: falha ao sincronizar acao', { error });
          await safe('retryCount', () =>
            putItem('pendingActions', { ...action, retries: action.retries + 1 })
          );
        }
      }

      this.notify('synced');
      onSynced?.(synced);
    } catch (error) {
      logger.error('offline: falha durante a sincronizacao', { error });
      this.notify('error');
    } finally {
      this.syncInProgress = false;
    }
  }
}