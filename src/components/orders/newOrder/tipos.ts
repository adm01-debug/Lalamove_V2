import type { OrderErrorField } from '@/lib/orderErrors';
import type { LalamoveCityCode } from '@/types/lalamove';

export type Step = 'form' | 'quoting' | 'quoted' | 'creating' | 'done';

export interface QuotationResult {
  quotationId: string;
  stopIds: string[];
  totalFee: string;
  totalFeeCurrency: string;
  expiresAt: string;
}

/** Etapa 10 — diferença de preço detectada na revalidação da cotação. */
export interface PriceChange {
  from: string;
  to: string;
}

export interface ServerFieldError {
  field: OrderErrorField;
  message: string;
}

export type FormFieldUpdater = (
  field: string,
  value: string | boolean | string[] | number,
) => void;

export interface NewOrderFormState {
  senderName: string;
  senderPhone: string;
  recipientName: string;
  recipientPhone: string;
  pickupAddress: string;
  deliveryAddress: string;
  // Praca da coleta: decide quais serviceType a Lalamove aceita (422 se errado).
  city: LalamoveCityCode;
  vehicleType: string;
  remarks: string;
  specialRequests: string[];
  isPODEnabled: boolean;
  internalOrderId: string;
  internalNotes: string;
  // Scheduled pickup (Lalamove v3: ISO-8601 UTC; janela 30min-30dias)
  scheduleAt: string;
  // Item Information (Lalamove v3)
  itemQuantity: string;
  itemWeight: string;
  itemCategories: string[];
  itemHandling: string[];
  // Etapa 36 (D1): quem recebe os avisos da coleta ("motorista a caminho",
  // "chegou"). Vazio = o servidor cai em `supplier_contact` e depois no
  // contato do stop 0 da Lalamove (`_shared/phone.ts:87-96`).
  pickupContactName: string;
  pickupContactPhone: string;
  // Guardian fields
  autoNotifySupplier: boolean;
  supplierContact: string;
  stalledThreshold: number;
  requiresPod: boolean;
  // Etapa 90: override por pedido dos padroes globais de `geo_defaults`.
  approachRadius: string;
  approachEta: string;
  notifyDeliveryContact: 'inherit' | 'yes' | 'no';
}

/** Janela do agendamento: 30min a 30 dias no futuro. */
export interface ScheduleValidation {
  valid: boolean;
  iso: string;
  error: string;
}
