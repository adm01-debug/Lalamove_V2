// E407: trava do teto da corrida, antes do POST /orders. Sem `liberada`, nada e
// chamado na Lalamove. A regra (valor, regiao, pendencia) mora no banco.

type Rpc = (nome: string, args: Record<string, unknown>) => PromiseLike<{
  data: unknown;
  error: { message?: string } | null;
}>;

export interface CorridaPedida {
  cotacao: Record<string, unknown> | undefined;
  quotationId: string | null;
  solicitanteId: string | null;
  scheduleAt: string | null;
  metadata: Record<string, unknown> | undefined;
}

export type Trava =
  | { liberada: true; aprovacaoId: string | null }
  | { liberada: false; http: number; corpo: Record<string, unknown> };

/**
 * Identidade da corrida que sobrevive a recotacao: a Lalamove troca o
 * quotationId a cada cotacao, e a aprovacao sai minutos ou horas depois.
 */
export async function chaveDaCorrida(
  cotacao: Record<string, unknown>,
  solicitanteId: string | null,
  scheduleAt: string | null,
): Promise<string> {
  const paradas = (Array.isArray(cotacao.stops) ? cotacao.stops : []).map((p) => {
    const c = (p as { coordinates?: { lat?: unknown; lng?: unknown } }).coordinates;
    return [Number(c?.lat).toFixed(5), Number(c?.lng).toFixed(5)];
  });
  const texto = JSON.stringify([solicitanteId, cotacao.serviceType ?? null, scheduleAt, paradas]);
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const primeiraLinha = (data: unknown) =>
  (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | null | undefined;

const barra = (http: number, code: string, error: string, extra: Record<string, unknown> = {}): Trava => (
  { liberada: false, http, corpo: { error, code, ...extra } }
);

const indisponivel = () =>
  barra(503, 'TETO_INDISPONIVEL', 'Nao foi possivel aplicar a regra do teto da corrida agora. Tente novamente em instantes.');

export async function travaDoTeto(db: { rpc: Rpc }, c: CorridaPedida): Promise<Trava> {
  // O valor e o da cotacao da Lalamove, nunca o que o navegador informou.
  const preco = Number((c.cotacao?.priceBreakdown as Record<string, string> | undefined)?.total);
  if (!c.cotacao || !Number.isFinite(preco) || preco <= 0) {
    return barra(409, 'COTACAO_INVALIDA_PARA_TETO', 'Nao foi possivel confirmar o valor da corrida antes de cria-la. Cote novamente.');
  }

  const { data, error } = await db.rpc('corrida_avaliar_teto', {
    p_valor: preco,
    p_idempotencia: await chaveDaCorrida(c.cotacao, c.solicitanteId, c.scheduleAt),
    p_quotation_id: c.quotationId,
    p_stops: Array.isArray(c.cotacao.stops) ? c.cotacao.stops : [],
    p_stops_metadata: {
      pickup: c.metadata?.pickupAddressComponents ?? null,
      delivery: c.metadata?.deliveryAddressComponents ?? null,
    },
    p_solicitante: c.solicitanteId,
  });
  const linha = primeiraLinha(data);
  if (error || !linha) return indisponivel();

  if (linha.status === 'direto') return { liberada: true, aprovacaoId: null };

  if (linha.status === 'pendente' || linha.status === 'recusada') {
    return barra(202, 'CORRIDA_AGUARDANDO_APROVACAO', String(linha.motivo_descricao ?? 'Corrida aguardando aprovacao da Coordenacao de Logistica.'), {
      aprovacaoId: linha.aprovacao_id ?? null,
      status: linha.status,
      motivo: linha.motivo ?? null,
      valor: linha.valor ?? preco,
      teto: linha.teto ?? null,
    });
  }

  if (linha.status !== 'aprovada' || !linha.aprovacao_id) return indisponivel();

  // A aprovacao vale uma corrida: consumida no banco antes de chamar a Lalamove.
  const consumo = await db.rpc('corrida_consumir_aprovacao_para_criar', {
    p_aprovacao_id: linha.aprovacao_id,
    p_valor: preco,
  });
  const r = primeiraLinha(consumo.data);
  if (consumo.error || !r) return indisponivel();
  if (r.resultado !== 'ok') {
    return barra(409, 'APROVACAO_JA_CONSUMIDA', 'Esta corrida ja foi aprovada e criada em outra chamada.');
  }
  return { liberada: true, aprovacaoId: String(linha.aprovacao_id) };
}

/**
 * A Lalamove disse nao (4xx): nada foi criado e a aprovacao pode voltar a valer.
 * Timeout, rede ou 5xx ficam consumidos: a corrida pode ter nascido la.
 */
export const recusaDefinitiva = (r: { error?: string; status?: number }): boolean =>
  Boolean(r.error) && typeof r.status === 'number' && r.status >= 400 && r.status < 500 && r.status !== 408;
