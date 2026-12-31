import { isValidPhoneKind } from '@/lib/masks';
import type { OrderErrorField } from '@/lib/orderErrors';
import type { NewOrderController } from './useNewOrderController';

/**
 * UX-117 / UX-119: o formulario de novo pedido virou 4 passos. Cada passo
 * declara, em uma frase, o que falta para liberar o "Continuar" — o motivo vai
 * no `title` do botao e num aviso `role="status"`, entao o operador entende o
 * bloqueio em vez de ver um botao apagado.
 */
export interface PassoDoPedido {
  id: 'remetente' | 'destinatario' | 'rota' | 'extras';
  titulo: string;
  descricao: string;
  /** `null` libera o Continuar; string explica o que falta. */
  bloqueio: (c: NewOrderController) => string | null;
}

export const PASSOS_DO_PEDIDO: PassoDoPedido[] = [
  {
    id: 'remetente',
    titulo: 'Remetente',
    descricao: 'Quem envia e onde a coleta acontece.',
    bloqueio: (c) => {
      if (!c.form.senderName.trim()) return 'Informe o nome de quem envia.';
      // Item 553: remetente aceita fixo da empresa.
      if (!isValidPhoneKind(c.senderPhoneValidation, 'landline')) {
        return c.senderPhoneValidation.valid ? null : c.senderPhoneValidation.error;
      }
      if (!c.form.pickupAddress.trim()) return 'Informe o endereco de coleta.';
      return null;
    },
  },
  {
    id: 'destinatario',
    titulo: 'Destinatario',
    descricao: 'Quem recebe e onde entregar.',
    bloqueio: (c) => {
      if (!c.form.recipientName.trim()) return 'Informe o nome de quem recebe.';
      // Item 553: destinatario recebe SMS de status, entao continua celular.
      if (!isValidPhoneKind(c.recipientPhoneValidation, 'mobile')) {
        return c.recipientPhoneValidation.valid
          ? 'O telefone de quem recebe precisa ser celular.'
          : c.recipientPhoneValidation.error;
      }
      if (!c.form.deliveryAddress.trim()) return 'Informe o endereco de entrega.';
      return null;
    },
  },
  {
    id: 'rota',
    titulo: 'Rota e veiculo',
    descricao: 'Praca da coleta, servico e informacoes da carga.',
    bloqueio: (c) => {
      if (!c.form.city) return 'Escolha a praca da coleta.';
      if (!c.availableVehicleTypes.some((v) => v.value === c.form.vehicleType))
        return 'Escolha um veiculo disponivel nesta praca.';
      return null;
    },
  },
  {
    id: 'extras',
    titulo: 'Extras e agendamento',
    descricao: 'Agendamento, pedidos especiais e acompanhamento do motorista.',
    bloqueio: (c) => {
      if (!c.scheduleValidation.valid) return c.scheduleValidation.error;
      if (!c.approachRadiusValidation.valid) return c.approachRadiusValidation.error;
      if (!c.approachEtaValidation.valid) return c.approachEtaValidation.error;
      return null;
    },
  },
];

export const TOTAL_DE_PASSOS = PASSOS_DO_PEDIDO.length;

const PASSO_DO_CAMPO: Record<NonNullable<OrderErrorField>, PassoDoPedido['id']> = {
  senderPhone: 'remetente',
  address: 'remetente',
  recipientPhone: 'destinatario',
  vehicle: 'rota',
  specialRequests: 'extras',
  schedule: 'extras',
};

/** Passo em que esta o campo recusado pelo servidor; sem campo, o primeiro. */
export function passoDoCampo(field: OrderErrorField | undefined): number {
  return field ? PASSOS_DO_PEDIDO.findIndex((p) => p.id === PASSO_DO_CAMPO[field]) : 0;
}
