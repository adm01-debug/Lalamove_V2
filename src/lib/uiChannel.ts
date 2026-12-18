import type { ThemeState } from '@/hooks/themeSettings';

/**
 * Item 509 (UX-157): canal unico entre abas do mesmo navegador.
 *
 * Usa BroadcastChannel quando existe e cai para o evento `storage` do
 * navegador (disparado nas outras abas ao gravar em localStorage) quando nao
 * existe. Em ambiente sem `window` publicar/assinar viram no-op.
 */
export const CANAL_UI = 'lalamove-ui';
export const CHAVE_STORAGE_UI = 'lalamove-ui-evento';

export type EventoUi =
  | { tipo: 'pedido-criado'; lalamoveId?: string | null }
  | { tipo: 'tema-alterado'; state: ThemeState }
  | { tipo: 'menu-lateral'; collapsed: boolean }
  | { tipo: 'menu-categorias'; ids: string[] };

function temBroadcastChannel(): boolean {
  return typeof BroadcastChannel !== 'undefined';
}

function ehEventoUi(valor: unknown): valor is EventoUi {
  if (!valor || typeof valor !== 'object') return false;
  const evento = valor as Record<string, unknown>;
  switch (evento.tipo) {
    case 'pedido-criado':
      return evento.lalamoveId === undefined || evento.lalamoveId === null || typeof evento.lalamoveId === 'string';
    case 'tema-alterado':
      return Boolean(evento.state) && typeof evento.state === 'object';
    case 'menu-lateral':
      return typeof evento.collapsed === 'boolean';
    case 'menu-categorias':
      return Array.isArray(evento.ids) && evento.ids.every((id) => typeof id === 'string');
    default:
      return false;
  }
}

export function publicarUi(evento: EventoUi): void {
  try {
    if (temBroadcastChannel()) {
      const canal = new BroadcastChannel(CANAL_UI);
      try {
        canal.postMessage(evento);
      } finally {
        canal.close();
      }
      return;
    }
    if (typeof window === 'undefined') return;
    // `_origem` garante que o valor muda mesmo repetindo o mesmo evento: sem
    // isso o navegador nao dispara `storage` na outra aba.
    window.localStorage.setItem(
      CHAVE_STORAGE_UI,
      JSON.stringify({ ...evento, _origem: `${Date.now()}-${Math.random()}` }),
    );
  } catch {
    // Sincronizacao entre abas e best-effort: nunca pode quebrar a acao local.
  }
}

export function assinarUi(ouvinte: (evento: EventoUi) => void): () => void {
  if (temBroadcastChannel()) {
    const canal = new BroadcastChannel(CANAL_UI);
    const aoReceber = (mensagem: MessageEvent) => {
      if (ehEventoUi(mensagem.data)) ouvinte(mensagem.data);
    };
    canal.addEventListener('message', aoReceber);
    return () => {
      canal.removeEventListener('message', aoReceber);
      canal.close();
    };
  }
  if (typeof window === 'undefined') return () => {};
  const aoStorage = (evento: StorageEvent) => {
    if (evento.key !== CHAVE_STORAGE_UI || !evento.newValue) return;
    try {
      const dados: unknown = JSON.parse(evento.newValue);
      if (ehEventoUi(dados)) ouvinte(dados);
    } catch {
      // payload de outra versao/corrompido: ignora
    }
  };
  window.addEventListener('storage', aoStorage);
  return () => window.removeEventListener('storage', aoStorage);
}
