/**
 * Mapa canônico de erros Lalamove (Etapa 5 do roteiro).
 *
 * Toda mensagem exibida ao usuário nasce aqui — nenhum componente inventa texto.
 */

export interface LalamoveErrorInfo {
  /** Título curto exibido no toast/alerta. */
  title: string;
  /** Orientação de correção em PT-BR. */
  description: string;
  /** `true` quando repetir a mesma requisição pode resolver. */
  retryable: boolean;
}

/** Erros REST v3 por `errors[0].id`. */
export const V3_ERROR_MAP: Readonly<Record<string, LalamoveErrorInfo>> = {
  ERR_INVALID_FIELD: {
    title: 'Dados inválidos',
    description: 'Um campo do pedido foi recusado pela Lalamove. Revise os dados destacados.',
    retryable: false,
  },
  ERR_INVALID_QUOTATION_ID: {
    title: 'Cotação expirada',
    description: 'A cotação expirou (validade de 5 minutos). Gere uma nova cotação para continuar.',
    retryable: false,
  },
  ERR_ORDER_EDIT: {
    title: 'Pedido não editável',
    description: 'Não é possível editar o pedido enquanto ele estiver procurando motorista.',
    retryable: false,
  },
  ERR_CANCELLATION: {
    title: 'Cancelamento não permitido',
    description: 'Este pedido já foi cancelado ou não está mais em uma fase cancelável.',
    retryable: false,
  },
  ERR_INVALID_TIPS: {
    title: 'Bônus inválido',
    description: 'O bônus (priority fee) só pode ser aumentado. Informe um valor maior que o atual.',
    retryable: false,
  },
  ERR_ORDER_NOT_FOUND: {
    title: 'Pedido não encontrado',
    description: 'O identificador do pedido não existe na Lalamove.',
    retryable: false,
  },
  ERR_DRIVER_NOT_FOUND: {
    title: 'Motorista não encontrado',
    description: 'Ainda não há motorista atribuído a este pedido.',
    retryable: false,
  },
  ERR_OUT_OF_SERVICE_AREA: {
    title: 'Endereço fora da área de atendimento',
    description:
      'A Lalamove não atende um dos endereços informados. Confira a coleta, a entrega e a cidade escolhida.',
    retryable: false,
  },
};
