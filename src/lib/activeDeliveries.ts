import { supabase } from '@/integrations/supabase/client';
import { uniqueTopic } from '@/lib/realtimeTopic';
import { logger } from '@/utils/logger';

export interface ActiveDelivery {
  id: string;
  order_id: string;
  driver_id: string;
  current_latitude: number;
  current_longitude: number;
  speed: number | null;
  eta_minutes: number | null;
  is_stopped: boolean | null;
  is_on_route: boolean | null;
  last_updated?: string;
  driver?: {
    name: string;
    phone: string | null;
    vehicle_type: string;
  };
  order?: {
    lalamove_id: string;
    internal_order_id: string | null;
    customer_name: string;
    pickup_address: string;
    delivery_address: string;
    status: string;
    pickup_latitude: number | null;
    pickup_longitude: number | null;
    delivery_latitude: number | null;
    delivery_longitude: number | null;
  };
}

/**
 * Etapa 229: fonte unica de `active_tracking` da tela do mapa.
 *
 * Antes, a pagina e o `useTrackingData` (usado pelo LiveMap, GoogleMapsCanvas e
 * Google3DCanvas) consultavam a mesma tabela em paralelo, cada um com seu intervalo
 * e seu canal Realtime — 2 a 3 vezes o custo de banco pelo mesmo dado. Agora a
 * consulta e o canal vivem aqui e a pagina e o hook consomem a mesma lista.
 *
 * O select e o superconjunto das duas consultas antigas: a pagina nao precisava de
 * lat/lng, mas o mapa precisa (`useTrackingData` trazia) — manter os dois conjuntos
 * separados era exatamente o que duplicava as colunas do join.
 */
const LIST_SELECT = `
  *,
  driver:drivers_safe_view(name, phone, vehicle_type),
  order:lalamove_orders(
    lalamove_id, internal_order_id, customer_name,
    pickup_address, delivery_address, status,
    pickup_latitude, pickup_longitude, delivery_latitude, delivery_longitude
  )
`;

type Listener = (linhas: ActiveDelivery[]) => void;
/** Avisa que a carga (inicial, por evento ou pela rede de seguranca) falhou. */
type ErrorListener = () => void;

/** Payload cru de `postgres_changes` em `active_tracking` (etapa 82). */
export type ActiveTrackingEventPayload = {
  eventType?: string;
  new?: Record<string, unknown> | null;
  old?: { id?: string } | null;
};

/** Recebe o evento incremental sem precisar abrir um segundo canal. */
export type EventListener = (payload: ActiveTrackingEventPayload) => void;

const inscritos = new Set<Listener>();
const ouvintesEvento = new Set<EventListener>();
const ouvintesErro = new Set<ErrorListener>();
let cache: ActiveDelivery[] = [];
let emVoo: Promise<ActiveDelivery[] | null> | null = null;
let canal: ReturnType<typeof supabase.channel> | null = null;
let debounce: ReturnType<typeof setTimeout> | null = null;
let redeDeSeguranca: ReturnType<typeof setInterval> | null = null;

/**
 * Etapa 82: janela de agrupamento dos eventos de `active_tracking`.
 *
 * O GPS de cada motorista publica a cada poucos segundos; com 50 entregas isso
 * virava uma rajada de eventos e um refetch por evento. Com a janela, 10 eventos
 * em 1 s geram 1 consulta. O refetch completo e proposital: o payload do evento
 * nao traz os joins (`driver`, `order`) e a linha mesclada ficaria sem nome.
 */
export const JANELA_EVENTOS_MS = 1000;

/**
 * Etapa 82: rede de seguranca. O caminho rapido e o evento realtime; se o canal
 * cair (proxy, aba suspensa, socket derrubado) nada mais chega, entao uma recarga
 * completa a cada 30 s cobre linha nova e os joins (`driver`/`order`) que o
 * payload do evento nao traz.
 */
export const REDE_SEGURANCA_MS = 30_000;

/**
 * Etapa 84: rede de seguranca apertada quando o canal Realtime cai.
 *
 * O plano da etapa 84 pede "so o realtime + fallback de polling 15 s **quando o
 * canal cair**". Com o socket saudavel o evento cobre a tela; sem ele so resta
 * consultar, entao o intervalo aperta para 15 s ate o canal voltar a `SUBSCRIBED`.
 */
export const REDE_SEGURANCA_CAIDA_MS = 15_000;

/** Recarga quando o Realtime esta desligado pela flag `realtime_map_updates`. */
export const RECARGA_SEM_REALTIME_MS = 10_000;

let realtimeLigado = true;
/** Descarta o status tardio de um canal que ja foi fechado. */
let geracaoDoCanal = 0;

/** Intervalo em vigor — evita recriar o `setInterval` quando o status repete. */
let intervaloRede = REDE_SEGURANCA_MS;

/** Busca a lista uma vez e reparte com todos os inscritos. */
export async function carregarActiveDeliveries(): Promise<ActiveDelivery[] | null> {
  if (emVoo) return emVoo;
  emVoo = (async () => {
    const { data, error } = await supabase
      .from('active_tracking')
      .select(LIST_SELECT)
      .eq('tracking_status', 'ACTIVE')
      .order('last_updated', { ascending: false });
    emVoo = null;
    if (error) {
      logger.error('Error fetching tracking data:', error);
      ouvintesErro.forEach((fn) => fn());
      return null;
    }
    cache = (data ?? []) as ActiveDelivery[];
    inscritos.forEach((fn) => fn(cache));
    return cache;
  })();
  return emVoo;
}

/** Limpa cache/consulta em voo — usado nos testes e ao sair da aplicacao. */
export function resetActiveDeliveriesCache() {
  cache = [];
  emVoo = null;
  if (debounce !== null) {
    clearTimeout(debounce);
    debounce = null;
  }
  desligarRedeDeSeguranca();
  intervaloRede = REDE_SEGURANCA_MS;
}

/** Etapa 82: agenda uma unica recarga para a rajada de eventos em andamento. */
function agendarRecarga() {
  if (debounce !== null) clearTimeout(debounce);
  debounce = setTimeout(() => {
    debounce = null;
    void carregarActiveDeliveries();
  }, JANELA_EVENTOS_MS);
}

/** Etapa 82: entrega o evento para quem precisa do incremental, sem novo canal. */
function aoReceberEvento(payload: ActiveTrackingEventPayload) {
  agendarRecarga();
  ouvintesEvento.forEach((fn) => fn(payload));
}

/** Liga o intervalo da rede de seguranca, se ainda nao estiver ligado. */
function ligarRedeDeSeguranca(ms: number) {
  if (redeDeSeguranca !== null) return;
  intervaloRede = ms;
  redeDeSeguranca = setInterval(() => {
    void carregarActiveDeliveries();
  }, ms);
}

function desligarRedeDeSeguranca() {
  if (redeDeSeguranca !== null) {
    clearInterval(redeDeSeguranca);
    redeDeSeguranca = null;
  }
}

/**
 * Etapa 84: troca a cadencia da rede de seguranca conforme a saude do canal.
 *
 * `SUBSCRIBED` = caminho rapido funcionando -> 30 s. Qualquer status de falha
 * (`CHANNEL_ERROR`, `TIMED_OUT`, `CLOSED`) = o evento nao chega mais -> 15 s.
 * Tambem recarrega na hora ao se recuperar, porque os eventos perdidos durante
 * a queda nao sao reenviados.
 */
function aoMudarStatus(status: string) {
  const caiu = status !== 'SUBSCRIBED';
  const alvo = caiu ? REDE_SEGURANCA_CAIDA_MS : REDE_SEGURANCA_MS;
  const estavaCaido = intervaloRede === REDE_SEGURANCA_CAIDA_MS;
  if (redeDeSeguranca !== null && intervaloRede !== alvo) {
    desligarRedeDeSeguranca();
    ligarRedeDeSeguranca(alvo);
  } else if (redeDeSeguranca === null) {
    intervaloRede = alvo;
  }
  // A primeira conexao tambem emite `SUBSCRIBED`, mas ali a carga inicial ja cobre.
  if (!caiu && estavaCaido) void carregarActiveDeliveries();
}

function abrirCanal() {
  const geracao = ++geracaoDoCanal;
  canal = supabase
    .channel(uniqueTopic('live-map-tracking'))
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'active_tracking' },
      aoReceberEvento,
    )
    .subscribe((status) => {
      if (geracao === geracaoDoCanal) aoMudarStatus(status);
    });
}

function fecharCanal() {
  geracaoDoCanal++;
  if (canal) supabase.removeChannel(canal);
  canal = null;
}

/**
 * Chave `realtime_map_updates`: desligada, fecha o canal e recarrega a cada 10 s;
 * religada, reabre o canal. Vale para a pagina e para os mapas, que dividem a fonte.
 */
export function definirRealtimeDoMapa(ligado: boolean) {
  if (ligado === realtimeLigado) return;
  realtimeLigado = ligado;
  if (inscritos.size === 0) return;
  desligarRedeDeSeguranca();
  if (ligado) {
    abrirCanal();
    ligarRedeDeSeguranca(REDE_SEGURANCA_MS);
  } else {
    fecharCanal();
    ligarRedeDeSeguranca(RECARGA_SEM_REALTIME_MS);
  }
}

/**
 * Assina a lista (cache + realtime). Devolve a funcao de cancelamento.
 *
 * Etapa 82: `aoEvento` recebe o payload incremental pelo **mesmo** canal. Antes
 * cada consumidor abria o seu proprio canal em `active_tracking`; agora a tabela
 * tem um canal por sessao, com a rajada de pings agrupada em `JANELA_EVENTOS_MS`.
 */
export function assinarActiveDeliveries(
  ouvinte: Listener,
  aoEvento?: EventListener,
  aoErro?: ErrorListener,
): () => void {
  inscritos.add(ouvinte);
  if (aoEvento) ouvintesEvento.add(aoEvento);
  if (aoErro) ouvintesErro.add(aoErro);
  if (cache.length > 0) ouvinte(cache);

  if (inscritos.size === 1) {
    void carregarActiveDeliveries();
    if (realtimeLigado) abrirCanal();
    ligarRedeDeSeguranca(realtimeLigado ? REDE_SEGURANCA_MS : RECARGA_SEM_REALTIME_MS);
  }

  return () => {
    inscritos.delete(ouvinte);
    if (aoEvento) ouvintesEvento.delete(aoEvento);
    if (aoErro) ouvintesErro.delete(aoErro);
    if (inscritos.size === 0) {
      fecharCanal();
      if (debounce !== null) {
        clearTimeout(debounce);
        debounce = null;
      }
      desligarRedeDeSeguranca();
      intervaloRede = REDE_SEGURANCA_MS;
    }
  };
}
