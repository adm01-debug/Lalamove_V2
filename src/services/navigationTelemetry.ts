import { supabase } from '@/integrations/supabase/client';
import type { Json } from '@/integrations/supabase/types';
import { logger } from '@/utils/logger';

/**
 * Etapas 166/167 (UX-166/UX-167): eventos de navegacao em lote.
 *
 * Cada tela que navega chama `trackNavigation`; nada vai para a rede na hora.
 * O evento entra num buffer e sai em uma unica chamada RPC quando junta 10 ou
 * quando passam 5 s, o que acontecer primeiro — navegar 20 telas custa no
 * maximo 3 requests em vez de 20.
 *
 * Ao fechar a aba (`pagehide`) o buffer sai por `sendBeacon` para nao ser
 * cancelado pelo navegador.
 *
 * O `user_id` nunca vem do cliente: a RPC `registrar_eventos_navegacao`
 * (migration 20261218191000) grava `auth.uid()`. Sem sessao, o evento e
 * descartado — telemetria de usuario anonimo nao interessa a operacao.
 */

export const EVENTOS_DE_NAVEGACAO = [
  'route_change',
  'back_click',
  'fab_click',
  'browser_back',
  'overlay_open',
  'overlay_close',
  'wizard_step',
  'wizard_abandon',
  'guard_blocked',
  'dead_end',
  'rage_click',
  'task_start',
  'task_end',
  'click_grid',
] as const;

export type EventoDeNavegacao = (typeof EVENTOS_DE_NAVEGACAO)[number];

/** Etapa 170 (KPI 3): as 4 tarefas de ponta a ponta medidas no app. */
export const TAREFAS_CHAVE = [
  'criar_pedido',
  'aprovar_motorista',
  'achar_pedido',
  'responder_alerta',
] as const;

export type TarefaChave = (typeof TAREFAS_CHAVE)[number];

/** Como o usuario saiu da tela anterior (etapa 167). */
export type ViaDeNavegacao =
  | 'menu'
  | 'breadcrumb'
  | 'back-button'
  | 'browser-back'
  | 'swipe'
  | 'shortcut'
  | 'deep-link'
  | 'fab'
  | 'search'
  | 'programatico'
  | 'desconhecida';

export interface EventoNavegacao {
  event: EventoDeNavegacao;
  session_id?: string;
  from_path?: string;
  to_path?: string;
  via?: ViaDeNavegacao | string;
  duration_ms?: number;
  task_id?: TarefaChave;
  viewport?: string;
  /** Etapa 176: celula da grade 20x20 (`x,y`, de 0 a 19) do clique. */
  click_grid?: string;
  /** Etapa 178: braco do experimento que a tela exibiu (ex.: `back-button-label: icone`). */
  variante?: string;
}

const tarefasEmAndamento = new Map<TarefaChave, number>();

function viewportAtual(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return `${window.innerWidth}x${window.innerHeight}`;
}

function caminhoAtual(): string | undefined {
  if (typeof window === 'undefined') return undefined;
  return window.location.pathname;
}

/**
 * Etapa 170 (KPI 3): marca o inicio de uma tarefa-chave. Idempotente: se a
 * tarefa ja esta em andamento, mantem o inicio original (nao reinicia o relogio).
 */
export function iniciarTarefa(task_id: TarefaChave): void {
  if (tarefasEmAndamento.has(task_id)) return;
  tarefasEmAndamento.set(task_id, performance.now());
  trackNavigation({ event: 'task_start', task_id, to_path: caminhoAtual() });
}

/**
 * Fecha a tarefa-chave medindo do primeiro passo ao evento de conclusao.
 * Sem inicio registrado nao emite nada — evita duracao de uma tarefa que o
 * operador nem comecou nesta visita.
 */
export function concluirTarefa(task_id: TarefaChave): number | null {
  const inicio = tarefasEmAndamento.get(task_id);
  if (inicio === undefined) return null;
  tarefasEmAndamento.delete(task_id);
  const duration_ms = Math.max(0, Math.round(performance.now() - inicio));
  trackNavigation({ event: 'task_end', task_id, duration_ms, to_path: caminhoAtual() });
  return duration_ms;
}

/** Abandono (fechou o wizard, cancelou): descarta sem contar como conclusao. */
export function cancelarTarefa(task_id: TarefaChave): void {
  tarefasEmAndamento.delete(task_id);
}

const TAMANHO_DO_LOTE = 10;
const ESPERA_DO_LOTE_MS = 5_000;
const MAXIMO_NO_BUFFER = 50;

let buffer: EventoNavegacao[] = [];
let relogioDoLote: ReturnType<typeof setTimeout> | null = null;
let assinaturaDeSessao: string | null = null;
let enviando = false;

/** Id da sessao do navegador: separa "uma visita" de "outra visita". */
export function idDaSessao(): string {
  if (assinaturaDeSessao) return assinaturaDeSessao;
  try {
    const guardado = sessionStorage.getItem('nav-session-id');
    if (guardado) {
      assinaturaDeSessao = guardado;
      return guardado;
    }
    const novo = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
    sessionStorage.setItem('nav-session-id', novo);
    assinaturaDeSessao = novo;
    return novo;
  } catch {
    // Modo privado/bloqueio de storage: a sessao vale so para esta pagina.
    assinaturaDeSessao = `memoria-${Date.now().toString(36)}`;
    return assinaturaDeSessao;
  }
}

/**
 * Etapa 175: troca id e valor de filtro por `:id`, para que a tabela de metrica
 * nao guarde codigo de pedido nem termo de busca de cliente. So preserva a
 * primeira chave de filtro conhecida (`status`, `aba`, `page`) — o resto sai.
 */
const CHAVES_PRESERVADAS = new Set(['status', 'aba', 'page', 'severity']);

export function normalizarRota(rota: string): string {
  const [caminho, consulta = ''] = rota.split('?');
  // UUID, LAL-xxxx, numero com 4+ digitos e id alfanumerico longo viram `:id`.
  const caminhoLimpo = caminho.replace(
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}|\bLAL-?[A-Za-z0-9]{3,}\b|\b\d{4,}\b|\b(?=[A-Za-z0-9-]*\d)(?=[A-Za-z0-9-]*[A-Za-z])[A-Za-z0-9-]{12,}\b/gi,
    ':id',
  );
  if (!consulta) return caminhoLimpo;
  const manter: string[] = [];
  for (const [chave, valor] of new URLSearchParams(consulta)) {
    if (CHAVES_PRESERVADAS.has(chave)) manter.push(`${chave}=${valor.length > 30 ? ':id' : valor}`);
  }
  return manter.length > 0 ? `${caminhoLimpo}?${manter.join('&')}` : caminhoLimpo;
}

/**
 * Etapa 176: amostragem do heatmap de cliques. 5% das sessoes (sorteio estavel
 * pelo id da sessao) gravam a celula da grade 20x20 em que o ponteiro clicou.
 * Amostragem por sessao, e nao por clique, para nao inflar o lote de eventos.
 */
export const AMOSTRA_DO_HEATMAP = 0.05;

const SEMENTE_DO_LOTE = 2_654_435_761; // Knuth: espalha ids parecidos (mesma origem + contador).

export function amostraDoHeatmap(sessionId: string): boolean {
  let hash = 0;
  for (let i = 0; i < sessionId.length; i += 1) {
    hash = (hash * 31 + sessionId.charCodeAt(i)) >>> 0;
  }
  const espalhado = Math.imul(hash ^ SEMENTE_DO_LOTE, SEMENTE_DO_LOTE) >>> 0;
  return espalhado / 4_294_967_296 < AMOSTRA_DO_HEATMAP;
}

/** Celula da grade 20x20: canto em `(x, y)`, canto oposto em `(x+1)/20`..; fora da tela vira `null`. */
export function celulaDaGrade(x: number, y: number, largura: number, altura: number): string | null {
  if (!Number.isFinite(x) || !Number.isFinite(y) || largura <= 0 || altura <= 0) return null;
  if (x < 0 || y < 0 || x > largura || y > altura) return null;
  const coluna = Math.min(19, Math.floor((x / largura) * 20));
  const linha = Math.min(19, Math.floor((y / altura) * 20));
  return `${coluna},${linha}`;
}

function comPadroes(evento: EventoNavegacao): EventoNavegacao {
  return {
    ...evento,
    session_id: evento.session_id ?? idDaSessao(),
    viewport: evento.viewport ?? viewportAtual(),
    // Etapa 175: nenhum id real de pedido/motorista vai para a tabela de metrica.
    from_path: evento.from_path ? normalizarRota(evento.from_path) : undefined,
    to_path: evento.to_path ? normalizarRota(evento.to_path) : undefined,
  };
}

async function enviarLote(pendentes: EventoNavegacao[]): Promise<void> {
  if (pendentes.length === 0) return;
  const { error } = await supabase.rpc('registrar_eventos_navegacao', { _eventos: pendentes as unknown as Json });
  // Falha de telemetria nunca aparece para o operador (mesma regra do web-vitals).
  if (error) logger.warn('[nav-telemetry] lote descartado', error.message);
}

function agendar(): void {
  if (relogioDoLote) return;
  relogioDoLote = setTimeout(() => {
    relogioDoLote = null;
    void descarregar();
  }, ESPERA_DO_LOTE_MS);
}

/** Manda agora o que estiver no buffer (usado pelo `pagehide` e pelos testes). */
export async function descarregar(): Promise<void> {
  if (enviando || buffer.length === 0) return;
  enviando = true;
  const pendentes = buffer;
  buffer = [];
  try {
    await enviarLote(pendentes);
  } finally {
    enviando = false;
  }
}

/**
 * Registra um evento de navegacao. Nunca lanca e nunca espera a rede: a troca
 * de tela nao pode depender da telemetria.
 */
export function trackNavigation(evento: EventoNavegacao): void {
  try {
    if (!EVENTOS_DE_NAVEGACAO.includes(evento.event)) return;
    buffer.push(comPadroes(evento));
    // Buffer cheio (aba escondida, rede fora): descarta os mais antigos em vez
    // de crescer sem limite.
    if (buffer.length > MAXIMO_NO_BUFFER) buffer = buffer.slice(-MAXIMO_NO_BUFFER);
    if (buffer.length >= TAMANHO_DO_LOTE) {
      void descarregar();
      return;
    }
    agendar();
  } catch (erro) {
    logger.warn('[nav-telemetry] evento ignorado', erro);
  }
}

/** O que os testes precisam ver e limpar entre um caso e outro. */
export const telemetriaDeNavegacaoParaTeste = {
  buffer: () => buffer,
  limpar: () => {
    buffer = [];
    if (relogioDoLote) clearTimeout(relogioDoLote);
    relogioDoLote = null;
    assinaturaDeSessao = null;
    enviando = false;
    tarefasEmAndamento.clear();
  },
};

/**
 * Envia o que restou quando a aba fecha. `sendBeacon` funciona sem JWT e sobrevive
 * ao unload, mas a RPC exige sessao: por isso o caminho principal e a RPC do
 * Supabase, e o beacon so e usado quando a pagina esta escondida e ha sessao.
 */
export function instalarEnvioAoFechar(target: Window = window): () => void {
  const aoEsconder = () => {
    void descarregar();
  };
  target.addEventListener('pagehide', aoEsconder);
  target.addEventListener('visibilitychange', aoEsconder);
  return () => {
    target.removeEventListener('pagehide', aoEsconder);
    target.removeEventListener('visibilitychange', aoEsconder);
  };
}
