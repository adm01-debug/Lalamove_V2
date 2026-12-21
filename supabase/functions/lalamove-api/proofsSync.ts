import { logger } from '../_shared/logger.ts';

// Item 179 (AI-2.6): ate aqui o comprovante (POD/POP) so era gravado pelo webhook.
// Quando o evento se perde, o GET /v3/orders/{id} devolve `stops[].POD.status` (e o
// delivery_code) e o sync de reconciliacao deixava o comprovante em branco para sempre.
// Este modulo grava o que a propria Lalamove informa na sincronizacao. Imagem e data
// so existem no evento: o sync nunca toca nessas colunas e nunca rebaixa um
// comprovante ja entregue/coletado para pendente.

type StopDaApi = Record<string, unknown>;

const POD_STATUS_MAP: Record<string, string> = {
  PENDING: 'pending',
  DELIVERED: 'delivered',
  SIGNED: 'delivered',
  FAILED: 'failed',
  NOT_REQUIRED: 'NOT_REQUIRED',
  NOT_APPLICABLE: 'NOT_REQUIRED',
  NOTAPPLICABLE: 'NOT_REQUIRED',
};

const POP_STATUS_MAP: Record<string, string> = {
  PENDING: 'pending',
  PICKED_UP: 'picked_up',
  PICKEDUP: 'picked_up',
  COLLECTED: 'picked_up',
  FAILED: 'failed',
  NOT_REQUIRED: 'NOT_REQUIRED',
  NOT_APPLICABLE: 'NOT_REQUIRED',
  NOTAPPLICABLE: 'NOT_REQUIRED',
};

function normalizar(raw: unknown, mapa: Record<string, string>): string | null {
  if (typeof raw !== 'string') return null;
  const chave = raw.trim().toUpperCase().replace(/[\s-]+/g, '_');
  return mapa[chave] ?? null;
}

export function podStatusDoSync(raw: unknown): string | null {
  return normalizar(raw, POD_STATUS_MAP);
}

export function popStatusDoSync(raw: unknown): string | null {
  return normalizar(raw, POP_STATUS_MAP);
}

export interface ProvaDoStop {
  stopIndex: number;
  podStatus: string | null;
  popStatus: string | null;
  deliveryCode: string | null;
  deliveryCodeStatus: string | null;
}

function lerStatusDe(bloco: unknown): unknown {
  if (typeof bloco === 'string') return bloco;
  if (bloco && typeof bloco === 'object') return (bloco as Record<string, unknown>).status;
  return undefined;
}

// Extrai o comprovante de cada parada no formato da Lalamove v3:
// `stops[n].POD: { status }`, `stops[n].POP: { status }` e `delivery_code: { value, status }`.
export function provasDosStops(stops: StopDaApi[] | undefined): ProvaDoStop[] {
  const out: ProvaDoStop[] = [];
  (stops ?? []).forEach((s, stopIndex) => {
    const podStatus = podStatusDoSync(lerStatusDe(s.POD ?? s.pod ?? s.podStatus));
    const popStatus = popStatusDoSync(lerStatusDe(s.POP ?? s.pop ?? s.popStatus));
    const dc = (s.delivery_code ?? s.deliveryCode) as Record<string, unknown> | undefined;
    const dcValor = typeof dc?.value === 'string' && dc.value.trim() !== '' ? dc.value.trim() : null;
    const dcStatus = typeof dc?.status === 'string' && dc.status.trim() !== '' ? dc.status.trim() : null;
    if (!podStatus && !popStatus && !dcValor && !dcStatus) return;
    out.push({
      stopIndex,
      podStatus,
      popStatus,
      deliveryCode: dcValor,
      deliveryCodeStatus: dcStatus,
    });
  });
  return out;
}

const POD_FORTE = new Set(['delivered', 'failed']);
const POP_FORTE = new Set(['picked_up', 'failed']);

export function montarPatchProva(
  atual: Record<string, unknown> | null | undefined,
  nova: ProvaDoStop,
): Record<string, unknown> {
  const patch: Record<string, unknown> = {};
  if (nova.podStatus) {
    const atualPod = (atual?.pod_status as string | null) ?? null;
    const rebaixaria = atualPod && POD_FORTE.has(atualPod) && !POD_FORTE.has(nova.podStatus);
    const semMudanca = atualPod === nova.podStatus;
    if (!rebaixaria && !semMudanca) patch.pod_status = nova.podStatus;
  }
  if (nova.popStatus) {
    const atualPop = (atual?.pop_status as string | null) ?? null;
    const rebaixaria = atualPop && POP_FORTE.has(atualPop) && !POP_FORTE.has(nova.popStatus);
    const semMudanca = atualPop === nova.popStatus;
    if (!rebaixaria && !semMudanca) patch.pop_status = nova.popStatus;
  }
  if (nova.deliveryCode && nova.deliveryCode !== (atual?.delivery_code as string | null)) {
    patch.delivery_code = nova.deliveryCode;
  }
  if (nova.deliveryCodeStatus && nova.deliveryCodeStatus !== (atual?.delivery_code_status as string | null)) {
    patch.delivery_code_status = nova.deliveryCodeStatus;
  }
  return patch;
}

export type ComprovantesResultado =
  | { ok: true; comprovantes: number }
  | { ok: false; erro: string; mensagem: string };

// deno-lint-ignore no-explicit-any
export async function persistStopProofs(
  supabase: any,
  orderId: string,
  stops: StopDaApi[] | undefined,
): Promise<ComprovantesResultado> {
  const provas = provasDosStops(stops);
  if (provas.length === 0) return { ok: true, comprovantes: 0 };

  const { data: paradas, error: erroParadas } = await supabase
    .from('lalamove_stops')
    .select('id, stop_index')
    .eq('order_id', orderId);
  if (erroParadas) {
    logger.error('Error loading stops for proofs:', erroParadas);
    return { ok: false, erro: 'lalamove_stops', mensagem: String(erroParadas.message ?? erroParadas) };
  }
  const idPorIndice = new Map<number, string>();
  for (const p of (paradas ?? []) as Array<{ id: string; stop_index: number }>) {
    idPorIndice.set(Number(p.stop_index), p.id);
  }

  const stopIds = provas
    .map((p) => idPorIndice.get(p.stopIndex))
    .filter((id): id is string => !!id);
  if (stopIds.length === 0) return { ok: true, comprovantes: 0 };

  const { data: atuais, error: erroAtuais } = await supabase
    .from('lalamove_stop_proofs')
    .select('stop_id, pod_status, pop_status, delivery_code, delivery_code_status')
    .in('stop_id', stopIds);
  if (erroAtuais) {
    logger.error('Error loading stop proofs for sync:', erroAtuais);
    return { ok: false, erro: 'lalamove_stop_proofs', mensagem: String(erroAtuais.message ?? erroAtuais) };
  }
  const atualPorStop = new Map<string, Record<string, unknown>>();
  for (const a of (atuais ?? []) as Array<Record<string, unknown>>) {
    atualPorStop.set(String(a.stop_id), a);
  }

  let gravados = 0;
  for (const prova of provas) {
    const stopId = idPorIndice.get(prova.stopIndex);
    if (!stopId) continue;
    const patch = montarPatchProva(atualPorStop.get(stopId), prova);
    if (Object.keys(patch).length === 0) continue;
    const { error } = await supabase.from('lalamove_stop_proofs').upsert(
      { stop_id: stopId, order_id: orderId, ...patch },
      { onConflict: 'stop_id' },
    );
    if (error) {
      logger.error('Error saving stop proof from sync:', error);
      return { ok: false, erro: 'lalamove_stop_proofs', mensagem: String(error.message ?? error) };
    }
    gravados++;
  }
  return { ok: true, comprovantes: gravados };
}
