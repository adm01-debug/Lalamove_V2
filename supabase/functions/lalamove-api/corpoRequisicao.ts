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

/**
 * E021/OBS-N-01: o formulario mandava o objeto `metadata` inteiro para a
 * Lalamove — contato do fornecedor, nome e telefone de quem entrega na coleta,
 * componentes de endereco e regras internas de alerta. Nada disso e usado pela
 * Lalamove: e dado pessoal saindo sem necessidade. So o identificador interno
 * do pedido atravessa; o resto fica gravado nas colunas locais.
 */
export const CAMPOS_METADATA_PERMITIDOS = ['internalOrderId'] as const;

function metadataPermitido(
  metadata: Record<string, string> | undefined,
): Record<string, string> | undefined {
  if (!metadata) return undefined;
  const filtrado: Record<string, string> = {};
  for (const chave of CAMPOS_METADATA_PERMITIDOS) {
    const valor = metadata[chave];
    if (typeof valor === 'string' && valor.length > 0) filtrado[chave] = valor;
  }
  return Object.keys(filtrado).length > 0 ? filtrado : undefined;
}

/** Corpo do `POST /v3/orders` — campos opcionais so entram quando informados. */
export function montarCorpoDePedido(
  request: CorpoPedido,
): { data: CorpoPedido } {
  const metadata = metadataPermitido(request.metadata);
  return {
    data: {
      quotationId: request.quotationId,
      sender: request.sender,
      recipients: request.recipients,
      ...(request.isPODEnabled !== undefined &&
        { isPODEnabled: request.isPODEnabled }),
      ...(metadata && { metadata }),
    },
  };
}
