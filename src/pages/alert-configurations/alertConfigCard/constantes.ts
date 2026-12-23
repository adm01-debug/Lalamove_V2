import {
  Bell,
  Mail,
  MessageCircle,
  MessageSquare,
  Hash,
  Webhook,
  Clock,
  Zap,
  Settings2,
  Sparkles,
  Navigation,
  MapPin,
  FileWarning,
  UserMinus,
  Users,
  Wallet,
} from "lucide-react";

export const alertTypeLabels: Record<string, string> = {
  DRIVER_BLOCKED: 'Motorista Bloqueado',
  ROUTE_DEVIATION: 'Desvio de Rota',
  DRIVER_STOPPED: 'Motorista Parado',
  LATE_DELIVERY: 'Entrega Atrasada',
  APPROVAL_REQUIRED: 'Aprovação Necessária',
  ORDER_CANCELLED: 'Pedido Cancelado',
  INTEGRATION_FAILURE: 'Falha de Integração',
  // Eventos geo (plano Google Maps, etapa 72): sem rótulo aqui o card cai no fallback
  // `alert_type` cru e o operador não entende o que está ativando.
  DRIVER_APPROACHING_PICKUP: 'Motorista aproximando da coleta',
  DRIVER_ARRIVED_PICKUP: 'Motorista chegou na coleta',
  DRIVER_APPROACHING_DELIVERY: 'Motorista aproximando da entrega',
  DRIVER_ARRIVED_DELIVERY: 'Motorista chegou na entrega',
  ETA_DELAY: 'Atraso previsto pelo ETA',
  SUPPLIER_DELAY_NOTICE: 'Aviso de atraso ao fornecedor',
  MISSING_POD: 'POD não anexado',
  GEO_BUDGET_WARNING: 'Orçamento geo próximo do limite',
  // Tipos que faltavam aqui: sem entrada o card mostrava o enum cru ao operador.
  DRIVER_ASSIGNED: 'Motorista atribuído ao pedido',
  DRIVER_NO_CONFIRMATION: 'Motorista não confirmou a coleta',
  // Etapas 129/141: alertas de operacao da mensageria. Sem rotulo o card mostra o
  // enum cru e a operacao nao sabe o que esta ligando.
  MESSAGING_BUDGET_WARNING: 'Mensageria em 80% do teto mensal',
  MESSAGING_BUDGET_EXCEEDED: 'Teto mensal de mensageria estourado',
  MESSAGING_FAILURE_RATE: 'Muitas mensagens falhando',
  MESSAGING_CALLBACK_STUCK: 'Mensagem presa na fila',
  MESSAGING_CHANNEL_DOWN: 'WhatsApp ligado sem credencial',
  OPERATOR_ATTENTION: 'Mensagem do motorista aguardando operador',
  DRIVER_OPT_OUT: 'Motorista pediu para sair da mensageria',
  NAVIGATION_REGRESSION: 'Regressão de navegação (Voltar / tela sem saída)',
};
export const alertTypeDescriptions: Record<string, string> = {
  DRIVER_BLOCKED: 'Notifica quando um motorista na blocklist é atribuído a um pedido',
  ROUTE_DEVIATION: 'Alerta quando o motorista desvia significativamente da rota esperada',
  DRIVER_STOPPED: 'Alerta quando o motorista fica parado por muito tempo',
  LATE_DELIVERY: 'Notifica quando uma entrega ultrapassa o prazo estimado',
  APPROVAL_REQUIRED: 'Avisa quando um motorista precisa de aprovação manual',
  ORDER_CANCELLED: 'Notifica sobre cancelamentos de pedidos',
  INTEGRATION_FAILURE: 'Notifica quando uma integração externa (Lalamove, UAPI) falha',
  DRIVER_APPROACHING_PICKUP: 'Dispara quando o motorista entra no raio de aproximação da coleta',
  DRIVER_ARRIVED_PICKUP: 'Dispara quando o motorista chega na coleta (fora da janela de silêncio)',
  DRIVER_APPROACHING_DELIVERY: 'Dispara quando o motorista entra no raio de aproximação da entrega',
  DRIVER_ARRIVED_DELIVERY:
    'Dispara quando o motorista chega na entrega (fora da janela de silêncio)',
  ETA_DELAY: 'Dispara quando o ETA calculado passa do prazo combinado com o cliente',
  SUPPLIER_DELAY_NOTICE: 'Avisa o fornecedor que a coleta vai atrasar',
  MISSING_POD: 'Dispara quando o pedido é concluído sem comprovante de entrega',
  GEO_BUDGET_WARNING: 'Avisa quando o gasto geo cruza o percentual de alerta do orçamento',
  DRIVER_ASSIGNED: 'Avisa quando um motorista é atribuído a um pedido',
  DRIVER_NO_CONFIRMATION:
    'Dispara quando o motorista não responde ao pedido de confirmação da coleta no prazo',
  MESSAGING_BUDGET_WARNING: 'Avisa quando o gasto do mês chega a 80% do teto de mensageria',
  MESSAGING_BUDGET_EXCEEDED:
    'Avisa quando o teto do mês estoura: o SMS automático para e só o canal gratuito continua',
  MESSAGING_FAILURE_RATE: 'Avisa quando mais de 20% das mensagens da última hora falharam',
  MESSAGING_CALLBACK_STUCK:
    'Avisa quando há mensagem parada em "queued" por tempo demais (fila de envio possivelmente morta)',
  MESSAGING_CHANNEL_DOWN:
    'Avisa quando o WhatsApp está marcado como ligado mas falta credencial do Zapp: ninguém é avisado por lá',
  OPERATOR_ATTENTION:
    'Avisa quando o motorista escreve algo que o piloto automático não entende e alguém precisa responder',
  DRIVER_OPT_OUT:
    'Avisa quando o motorista responde SAIR: o canal automático é cortado e só o telefone resolve',
  NAVIGATION_REGRESSION:
    'Avisa quando o Voltar do navegador piora mais de 20% na semana ou quando uma tela nova passa a ter beco sem saída',
};
export const alertTypeIcons: Record<string, typeof Bell> = {
  DRIVER_BLOCKED: Zap,
  ROUTE_DEVIATION: Settings2,
  DRIVER_STOPPED: Bell,
  LATE_DELIVERY: Bell,
  APPROVAL_REQUIRED: Sparkles,
  ORDER_CANCELLED: Bell,
  INTEGRATION_FAILURE: Webhook,
  // Coleta e entrega usam ícones distintos para diferenciar os 4 eventos no painel.
  DRIVER_APPROACHING_PICKUP: Navigation,
  DRIVER_ARRIVED_PICKUP: MapPin,
  DRIVER_APPROACHING_DELIVERY: Navigation,
  DRIVER_ARRIVED_DELIVERY: MapPin,
  ETA_DELAY: Clock,
  SUPPLIER_DELAY_NOTICE: Clock,
  MISSING_POD: FileWarning,
  GEO_BUDGET_WARNING: Wallet,
  DRIVER_ASSIGNED: Bell,
  DRIVER_NO_CONFIRMATION: Clock,
  MESSAGING_BUDGET_WARNING: Wallet,
  MESSAGING_BUDGET_EXCEEDED: Wallet,
  MESSAGING_FAILURE_RATE: FileWarning,
  MESSAGING_CALLBACK_STUCK: Clock,
  MESSAGING_CHANNEL_DOWN: Webhook,
  OPERATOR_ATTENTION: MessageSquare,
  DRIVER_OPT_OUT: UserMinus,
  NAVIGATION_REGRESSION: Navigation,
};
export const channelIcons = {
  whatsapp: MessageCircle,
  sms: MessageSquare,
  email: Mail,
  slack: Hash,
  n8n: Webhook,
  // Grupos de trabalho da Promo: o Zapp Web V2 e o dono unico do WhatsApp
  // interno (ADR 006). `Users` diferencia grupo de contato individual.
  zapp_grupo: Users,
  // Colaborador (DP): contato individual no WhatsApp do Zapp Web V2.
  zapp: MessageCircle,
};
export const channelLabels = {
  whatsapp: 'WhatsApp',
  sms: 'SMS',
  email: 'Email',
  slack: 'Slack',
  n8n: 'N8N Webhook',
  zapp_grupo: 'Zapp (grupos)',
  zapp: 'Zapp (colaborador)',
};

/**
 * Etapa 72 do plano Google Maps: preview do template no próprio card.
 * `message_template` usa `{{variavel}}` (renderizado por `_shared/template.ts`
 * na edge). Antes o modal ensinava `{variavel}` com chave simples, então quem
 * seguia a dica gravava um template que saía literal na mensagem do cliente.
 */
export const TEMPLATE_SAMPLE: Record<string, string> = {
  driver_name: 'João Silva',
  driver_plate: 'ABC1D23',
  driver_id: 'drv_123',
  eta_min: '6',
  distance_m: '820',
  order_ref: '#1042',
  order_id: '1042',
  pickup_address: 'Rua XV de Novembro, 100 - Centro',
  pickup_contact_name: 'Maria',
  delivery_address: 'Av. Sete de Setembro, 3000 - Batel',
  share_link: 'https://tinyurl.com/exemplo',
  static_map_url: 'https://.../mapa.png',
  risk_score: '0.82',
  severity: 'INFO',
};

export const TEMPLATE_VARIABLES = Object.keys(TEMPLATE_SAMPLE);

export function renderPreview(template: string): string {
  return template.replace(
    /\{\{\s*([a-z_]+)\s*\}\}/gi,
    (match, name: string) => TEMPLATE_SAMPLE[name] ?? match,
  );
}
