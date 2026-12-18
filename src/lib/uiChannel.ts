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
  | { tipo: 'menu-categorias'; ids: string[] }
  | { tipo: 'acessibilidade-alterada'; settings: PreferenciasAcessibilidade };

export interface PreferenciasAcessibilidade {
  reducedMotion: 'auto' | 'on' | 'off';
  highContrast: boolean;
  fontSize: 'small' | 'medium' | 'large';
  focusIndicators: boolean;
}

function temBroadcastChannel(): boolean {
  return typeof BroadcastChannel !== 'undefined';
}

const MODOS_TEMA = new Set(['light', 'dark', 'auto', 'scheduled']);
const MODOS_MOVIMENTO = new Set(['auto', 'on', 'off']);
const TAMANHOS_FONTE = new Set(['small', 'medium', 'large']);

function ehPreferenciasAcessibilidade(valor: unknown): valor is PreferenciasAcessibilidade {
  if (!valor || typeof valor !== 'object') return false;
  const p = valor as Record<string, unknown>;
  return (
    typeof p.reducedMotion === 'string' &&
    MODOS_MOVIMENTO.has(p.reducedMotion) &&
    typeof p.highContrast === 'boolean' &&
    typeof p.fontSize === 'string' &&
    TAMANHOS_FONTE.has(p.fontSize) &&
    typeof p.focusIndicators === 'boolean'
  );
}

function ehEstadoTema(valor: unknown): valor is ThemeState {
  if (!valor || typeof valor !== 'object') return false;
  const estado = valor as Record<string, unknown>;
  if (typeof estado.mode !== 'string' || !MODOS_TEMA.has(estado.mode)) return false;
  const agenda = estado.schedule;
  if (!agenda || typeof agenda !== 'object') return false;
  const s = agenda as Record<string, unknown>;
  return (
    typeof s.enabled === 'boolean' &&
    typeof s.darkModeStart === 'string' &&
    typeof s.darkModeEnd === 'string' &&
    typeof s.useSystemTheme === 'boolean'
  );
}

/**
 * Item 657: toda mensagem do canal passa por validacao estrita antes de
 * qualquer efeito. Payload malformado ou de outra versao e ignorado sem
 * derrubar a tela.
 *
 * A validacao e escrita a mao (sem `zod`) de proposito: `src/lib/uiChannel.ts`
 * entra no bundle inicial por `useTheme`, e subir `zod` completo ou `zod/mini`
 * aqui custava ~38 KB gzip e estourava o budget de `initial-js` (medido na CI
 * da PR #1544: 449.8 KB contra teto de 439.6 KB).
 */
export function ehEventoUi(valor: unknown): valor is EventoUi {
  if (!valor || typeof valor !== 'object') return false;
  const evento = valor as Record<string, unknown>;
  switch (evento.tipo) {
    case 'pedido-criado':
      return evento.lalamoveId === undefined || evento.lalamoveId === null || typeof evento.lalamoveId === 'string';
    case 'tema-alterado':
      return ehEstadoTema(evento.state);
    case 'menu-lateral':
      return typeof evento.collapsed === 'boolean';
    case 'menu-categorias':
      return Array.isArray(evento.ids) && evento.ids.every((id) => typeof id === 'string');
    case 'acessibilidade-alterada':
      return ehPreferenciasAcessibilidade(evento.settings);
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
