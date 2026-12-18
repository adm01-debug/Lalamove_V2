import * as z from 'zod/mini';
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

const eventoSchema = z.discriminatedUnion('tipo', [
  z.object({
    tipo: z.literal('pedido-criado'),
    lalamoveId: z.optional(z.nullable(z.string())),
  }),
  z.object({
    tipo: z.literal('tema-alterado'),
    state: z.object({
      mode: z.enum(['light', 'dark', 'auto', 'scheduled']),
      schedule: z.object({
        enabled: z.boolean(),
        darkModeStart: z.string(),
        darkModeEnd: z.string(),
        useSystemTheme: z.boolean(),
      }),
    }),
  }),
  z.object({
    tipo: z.literal('menu-lateral'),
    collapsed: z.boolean(),
  }),
  z.object({
    tipo: z.literal('menu-categorias'),
    ids: z.array(z.string()),
  }),
]);

/**
 * Item 657: toda mensagem recebida do canal entre abas passa por validacao
 * zod antes de qualquer efeito. Payload malformado ou de outra versao e
 * ignorado sem derrubar a tela. Usa `zod/mini` para nao pesar o bundle inicial.
 */
export function ehEventoUi(valor: unknown): valor is EventoUi {
  return eventoSchema.safeParse(valor).success;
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
