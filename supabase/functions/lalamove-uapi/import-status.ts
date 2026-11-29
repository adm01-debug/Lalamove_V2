/**
 * Regras puras da importação em massa da UAPI (ação `bulk-import`).
 *
 * Extraídas do `index.ts` para poder testar sem rede: o achado C-009 foi um
 * upsert que rebaixava status e apagava endereço/cliente de pedidos já
 * corretos, porque o mapa da UAPI só cobre 4 estados.
 *
 * O mapa e a decisão de avanço vivem em `_shared/orderStatus.ts` desde a
 * etapa 076: eram a terceira e a quarta cópia das mesmas regras, e esta
 * devolvia `CANCELED` (grafia da API v3), recusado pelo enum `order_status`.
 */
import { UAPI_TO_INTERNAL, statusPodeAvancar } from "../_shared/orderStatus.ts";

/** Códigos numéricos da UAPI -> status interno. Fonte única. */
export const UAPI_STATUS_PARA_LOCAL: Record<number, string> = { ...UAPI_TO_INTERNAL };

export { statusPodeAvancar };