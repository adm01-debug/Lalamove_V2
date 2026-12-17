/**
 * Item 557 (AI-2.2) - cotacao persistida.
 *
 * A cotacao nasce na Lalamove e so existia na resposta HTTP: fechar a tela
 * perdia o preco, e ninguem sabia quando ela vencia. Aqui ficam as duas
 * decisoes puras que a edge usa para gravar em `lalamove_quotations`.
 */

/** TTL da cotacao na Lalamove: 5 minutos. */
export const QUOTATION_TTL_MS = 5 * 60 * 1000;

/**
 * `expiresAt` da Lalamove em ISO, ou o TTL padrao quando o campo falta ou vem
 * ilegivel - cotacao sem validade nao pode virar linha sem validade.
 */
export function quotationExpiration(raw: unknown, now = Date.now()): string {
  if (typeof raw === "string" && raw.length > 0) {
    const t = Date.parse(raw);
    if (!Number.isNaN(t)) return new Date(t).toISOString();
  }
  return new Date(now + QUOTATION_TTL_MS).toISOString();
}

export interface StopDaCotacao {
  stopId?: string;
  [k: string]: unknown;
}

export interface LinhaDaCotacao {
  quotation_id: string;
  service_type: string;
  total_fee: number | null;
  currency: string;
  expires_at: string;
  stops: StopDaCotacao[];
  price_breakdown: Record<string, unknown> | null;
  distance: unknown;
  created_by: string | null;
}

/** Desembrulha `{ data: {...} }` que a `lalamoveRequest` devolve. */
function desembrulhar(payload: unknown): Record<string, unknown> {
  if (!payload || typeof payload !== "object") return {};
  const envelope = payload as Record<string, unknown>;
  const interno = envelope.data;
  if (interno && typeof interno === "object") return interno as Record<string, unknown>;
  return envelope;
}

/**
 * Monta a linha de `lalamove_quotations` a partir da resposta da Lalamove.
 * Devolve `null` quando nao ha `quotationId`: sem id nao existe cotacao para
 * guardar, e gravar linha orfa sujaria a tabela.
 */
export function descreverCotacao(
  resposta: unknown,
  pedido: { serviceType?: string; stops?: StopDaCotacao[] },
  createdBy: string | null,
  now = Date.now(),
): LinhaDaCotacao | null {
  const dados = desembrulhar(resposta);
  const quotationId = typeof dados.quotationId === "string" ? dados.quotationId : "";
  if (!quotationId) return null;

  const preco = dados.priceBreakdown && typeof dados.priceBreakdown === "object"
    ? dados.priceBreakdown as Record<string, unknown>
    : null;
  const bruto = preco && typeof preco.total === "string" ? Number(preco.total) : NaN;

  const stops = Array.isArray(dados.stops)
    ? dados.stops as StopDaCotacao[]
    : Array.isArray(pedido.stops) ? pedido.stops : [];

  return {
    quotation_id: quotationId,
    service_type: String(dados.serviceType ?? pedido.serviceType ?? ""),
    total_fee: Number.isFinite(bruto) ? bruto : null,
    currency: typeof preco?.currency === "string" ? preco.currency as string : "BRL",
    expires_at: quotationExpiration(dados.expiresAt, now),
    stops,
    price_breakdown: preco,
    distance: dados.distance ?? null,
    created_by: createdBy,
  };
}