import { logger } from '@/utils/logger';
import { useState, useEffect, useCallback } from 'react';
import { toast } from 'sonner';
import { isPreviewHost } from '@/lib/previewHosts';
import { OfflineSyncManager } from '@/hooks/useOfflineStorage';


interface ServiceWorkerState {
  isSupported: boolean;
  isInstalled: boolean;
  isOnline: boolean;
  hasUpdate: boolean;
  registration: ServiceWorkerRegistration | null;
}

function shouldDisableAppServiceWorker(): boolean {
  if (!('serviceWorker' in navigator)) return true;
  if (!import.meta.env.PROD) return true;

  const { hostname, search } = window.location;
  const isEmbeddedPreview = window.self !== window.top;

  // Etapa 105: a lista de hosts de preview vive em `src/lib/previewHosts.ts` e é a
  // mesma injetada no `sw.js` no build — antes eram duas cópias que divergiam.
  return (
    search.includes('__lovable_token=') ||
    search.includes('sw=off') ||
    isEmbeddedPreview ||
    isPreviewHost(hostname)
  );
}

function isAppServiceWorker(registration: ServiceWorkerRegistration): boolean {
  return registration.active?.scriptURL.endsWith('/sw.js') === true ||
    registration.installing?.scriptURL.endsWith('/sw.js') === true ||
    registration.waiting?.scriptURL.endsWith('/sw.js') === true;
}

/** Evento na janela disparado quando o Background Sync do worker acorda a aba. */
export const SYNC_PENDING_ACTIONS_EVENT = 'lalamove:sync-pending-actions';

export function useServiceWorker() {
  const [state, setState] = useState<ServiceWorkerState>({
    isSupported: 'serviceWorker' in navigator,
    isInstalled: false,
    isOnline: navigator.onLine,
    hasUpdate: false,
    registration: null,
  });

  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(null);

  // Register service worker (disabled on Lovable preview to avoid stale chunks)
  useEffect(() => {
    if (!state.isSupported) return;

    // In dev/preview/editor frames, always unregister the app-shell SW and clear
    // only its caches. This prevents stale chunks and fetch proxy failures.
    if (shouldDisableAppServiceWorker()) {
      const cleanupPreviewCaching = async () => {
        try {
          const registrations = await navigator.serviceWorker.getRegistrations();
          await Promise.all(registrations.filter(isAppServiceWorker).map((registration) => registration.unregister()));

          const cacheNames = await caches.keys();
          await Promise.all(
            cacheNames
              .filter((name) => name.startsWith('lalamove-guardian-') || name.startsWith('lalamove-runtime-') || name.startsWith('runtime-cache-') || name === 'pending-actions')
              .map((name) => caches.delete(name))
          );

          setState((prev) => ({
            ...prev,
            isInstalled: false,
            hasUpdate: false,
            registration: null,
          }));
        } catch (error) {
          logger.error('[SW Hook] Preview cache cleanup failed:', error);
        }
      };

      cleanupPreviewCaching();
      return;
    }

    const registerSW = async () => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js', {
          scope: '/',
        });

        setState(prev => ({
          ...prev,
          isInstalled: true,
          registration,
        }));

        // Check for updates periodically
        registration.addEventListener('updatefound', () => {
          const newWorker = registration.installing;
          if (newWorker) {
            newWorker.addEventListener('statechange', () => {
              if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                if (import.meta.env.DEV) logger.log('[SW Hook] New version available');
                setWaitingWorker(newWorker);
                setState(prev => ({ ...prev, hasUpdate: true }));

                toast('Nova versão disponível', {
                  description: 'Clique para atualizar o aplicativo',
                  action: {
                    label: 'Atualizar',
                    onClick: () => updateServiceWorker(),
                  },
                  duration: 10000,
                });
              }
            });
          }
        });

        // Check for waiting service worker on load
        if (registration.waiting) {
          setWaitingWorker(registration.waiting);
          setState(prev => ({ ...prev, hasUpdate: true }));
        }

        // Etapa 105: sem isso o navegador só procurava versão nova ao abrir uma
        // aba, então quem deixava o app aberto (o caso de quem opera o dia todo)
        // nunca via o aviso de "nova versão" — o SW novo só entrava no próximo
        // F5. `update()` a cada minuto cumpre o "prompt em menos de 1 min".
        const intervaloAtualizacao = window.setInterval(() => {
          if (navigator.onLine) {
            registration.update().catch((error) => {
              if (import.meta.env.DEV) logger.warn('[SW Hook] Update check failed:', error);
            });
          }
        }, 60_000);

        return intervaloAtualizacao;
      } catch (error) {
        logger.error('[SW Hook] Registration failed:', error);
        return undefined;
      }
    };

    let intervalo: number | undefined;
    registerSW().then((id) => { intervalo = id; });

    return () => {
      if (intervalo !== undefined) window.clearInterval(intervalo);
    };
    // `updateServiceWorker` é estável (useCallback com [waitingWorker]) e é
    // chamado só no clique do toast: incluí-lo no array reiniciaria o registro
    // e o intervalo de 60 s a cada mudança de `waitingWorker`.
  }, [state.isSupported]);

  // Online/offline status
  useEffect(() => {
    const handleOnline = () => {
      setState(prev => ({ ...prev, isOnline: true }));
      toast.success('Conexão restaurada', {
        description: 'Você está online novamente',
      });
    };

    const handleOffline = () => {
      setState(prev => ({ ...prev, isOnline: false }));
      toast.warning('Sem conexão', {
        description: 'Você está offline. Algumas funcionalidades podem estar limitadas.',
        duration: 5000,
      });
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Update service worker
  const updateServiceWorker = useCallback(() => {
    if (!waitingWorker) return;

    waitingWorker.postMessage({ type: 'SKIP_WAITING' });
  }, [waitingWorker]);

  // Reload a aplicação quando um novo service worker assumir o controle.
  // Registrado uma única vez (e limpo no unmount) para não acumular listeners.
  // O mesmo listener repassa o aviso de Background Sync: o worker nao acessa o
  // IndexedDB da janela, entao quem drena a fila offline e o app (item 80).
  useEffect(() => {
    if (!state.isSupported) return;

    const handleControllerChange = () => {
      window.location.reload();
    };
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'SYNC_PENDING_ACTIONS') {
        window.dispatchEvent(new CustomEvent(SYNC_PENDING_ACTIONS_EVENT));
      }
    };

    navigator.serviceWorker.addEventListener('controllerchange', handleControllerChange);
    navigator.serviceWorker.addEventListener('message', handleMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', handleControllerChange);
      navigator.serviceWorker.removeEventListener('message', handleMessage);
    };
  }, [state.isSupported]);

  // Clear cache
  const clearCache = useCallback(async () => {
    if (!state.registration?.active) return;

    return new Promise<boolean>((resolve) => {
      const messageChannel = new MessageChannel();
      messageChannel.port1.onmessage = (event) => {
        if (event.data.success) {
          toast.success('Cache limpo', {
            description: 'O cache foi limpo com sucesso',
          });
          resolve(true);
        } else {
          resolve(false);
        }
      };

      state.registration?.active?.postMessage(
        { type: 'CLEAR_CACHE' },
        [messageChannel.port2]
      );
    });
  }, [state.registration]);

  // Get service worker version
  const getVersion = useCallback(async () => {
    if (!state.registration?.active) return null;

    return new Promise<string | null>((resolve) => {
      const messageChannel = new MessageChannel();
      messageChannel.port1.onmessage = (event) => {
        resolve(event.data.version);
      };

      state.registration?.active?.postMessage(
        { type: 'GET_VERSION' },
        [messageChannel.port2]
      );
    });
  }, [state.registration]);

  // Queue action for offline sync
  //
  // DT-28: esta funcao gravava em `caches.open('pending-actions')` e pedia
  // `sync.register`, mas o dreno unico do app (`OfflineSyncManager`) le a fila
  // do IndexedDB (`pendingActions`). As duas filas nunca se falavam: a acao ia
  // para o Cache Storage e ficava la para sempre. Agora ela entra na mesma
  // fila que o app drena — a do IndexedDB — e o dreno e pedido com
  // Background Sync quando existe, senao no evento `online`.
  const queueOfflineAction = useCallback(async (
    url: string,
    method: string,
    headers: Record<string, string>,
    body?: string
  ) => {
    try {
      const urlDoApp = new URL(url, window.location.origin);
      const tipo = urlDoApp.pathname.startsWith('/approvals') ? 'approval' : 'alert';
      const gravada = await OfflineSyncManager.getInstance().enqueue({
        type: 'update',
        entityType: tipo,
        entityId: urlDoApp.pathname,
        payload: { url: urlDoApp.pathname + urlDoApp.search, method, headers, body },
      });
      if (!gravada) return false;

      const syncManager = (state.registration as ServiceWorkerRegistration & {
        sync?: { register: (tag: string) => Promise<void> };
      } | null)?.sync;
      if (syncManager) {
        await syncManager.register('sync-pending-actions').catch(() => undefined);
      }
      return true;
    } catch (error) {
      logger.error('[SW Hook] Failed to queue offline action:', error);
      return false;
    }
  }, [state.registration]);

  return {
    ...state,
    updateServiceWorker,
    clearCache,
    getVersion,
    queueOfflineAction,
  };
}
