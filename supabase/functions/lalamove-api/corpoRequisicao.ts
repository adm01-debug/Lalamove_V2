// Item 123 (AT-05): a montagem do corpo mandado para a Lalamove ficava dentro do
// `index.ts` (case a case), entao um campo errado no POST de cotacao/pedido so
// aparecia em producao. Aqui a montagem e pura e testavel; `index.ts` so chama.

export interface CorpoQuotacao {
  serviceType: string;
  language: string;
  stops: Array<{ coordinates: { lat: string; lng: string }; address: string }>;
  scheduleAt?: string;
  isRouteOptimized?: boolean;
  specialRequests?: string[];
  item?: {
    quantity: string;
    weight: string;
    categories?: string[];
    handlingInstructions?: string[];
  };
}

/**
 * Corpo do `POST /v3/quotations`. `specialRequests` ja vem limpo pelo
 * `sanitizeSpecialRequests` (descartados os desconhecidos, recusados os
 * incompativeis com o veiculo).
 */
export function montarCorpoDeCotacao(request: {
  serviceType: string;
  language?: string;
  scheduleAt?: string;
  isRouteOptimized?: boolean;
  stops: CorpoQuotacao["stops"];
  item?: CorpoQuotacao["item"];
}, specialRequestsLimpos: string[]): { data: CorpoQuotacao } {
  return {
    data: {
      serviceType: request.serviceType,
      language: request.language || "pt_BR",
      stops: request.stops,
      ...(request.scheduleAt && { scheduleAt: request.scheduleAt }),
      ...(request.isRouteOptimized !== undefined &&
        { isRouteOptimized: request.isRouteOptimized }),
      ...(specialRequestsLimpos.length > 0 &&
        { specialRequests: specialRequestsLimpos }),
      ...(request.item && { item: request.item }),
    },
  };
}

export interface CorpoPedido {
  quotationId: string;
  sender: { stopId: string; name: string; phone: string };
  recipients: Array<
    { stopId: string; name: string; phone: string; remarks?: string }
  >;
  isPODEnabled?: boolean;
  metadata?: Record<string, string>;
}

/** Corpo do `POST /v3/orders` — campos opcionais so entram quando informados. */
export function montarCorpoDePedido(
  request: CorpoPedido,
): { data: CorpoPedido } {
  return {
    data: {
      quotationId: request.quotationId,
      sender: request.sender,
      recipients: request.recipients,
      ...(request.isPODEnabled !== undefined &&
        { isPODEnabled: request.isPODEnabled }),
      ...(request.metadata && { metadata: request.metadata }),
    },
  };
}
