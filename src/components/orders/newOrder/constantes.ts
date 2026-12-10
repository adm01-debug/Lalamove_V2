import { resolveDeliveryPoint, type GeoAddress } from '@/hooks/useGeoSearch';
import { SERVICE_CATALOG, servicesForCity, CITY_LABELS } from '@/lib/lalamoveCatalog';
import { SERVICE_EMOJI, ITEM_CATEGORY_LABELS, HANDLING_LABELS } from '@/lib/lalamoveLabels';
import {
  CITY_CODES,
  ITEM_CATEGORIES,
  HANDLING_INSTRUCTIONS,
  type LalamoveCityCode,
} from '@/types/lalamove';
import type { NewOrderFormState } from './tipos';

/** Converts a Date to the `yyyy-MM-ddTHH:mm` format expected by datetime-local inputs,
 *  adjusted for the local timezone so the picker shows the correct local time. */
export function toLocalInputValue(date: Date): string {
  const tzOffset = date.getTimezoneOffset() * 60_000;
  return new Date(date.getTime() - tzOffset).toISOString().slice(0, 16);
}

export function vehicleTypesForCity(city: LalamoveCityCode) {
  return servicesForCity(city).map(value => ({
    value,
    label: `${SERVICE_EMOJI[value]} ${SERVICE_CATALOG[value].label}`,
    description:
      `até ${SERVICE_CATALOG[value].maxWeightKg} kg` +
      (SERVICE_CATALOG[value].cities === null
        ? ' — todas as cidades'
        : ` — ${SERVICE_CATALOG[value].cities!.length} cidades`),
  }));
}

export const cityOptions = CITY_CODES.map(value => ({ value, label: CITY_LABELS[value] }));

export const itemCategoryOptions = ITEM_CATEGORIES.map(value => ({
  value,
  label: ITEM_CATEGORY_LABELS[value],
}));

export const handlingInstructionOptions = HANDLING_INSTRUCTIONS.map(value => ({
  value,
  label: HANDLING_LABELS[value],
}));

/**
 * Etapa 35: coordenada da parada para a cotação.
 *
 * A Lalamove aceita parada só com endereço (ela geocodifica para cobrar a distância) e
 * **rejeita** lat/lng 0,0 com `ERR_OUT_OF_SERVICE_AREA` — por isso este helper devolve
 * `{}` em vez de um placeholder quando não há ponto. Quando o operador escolheu uma
 * sugestão, mandamos o ponto exato: o que ele viu no mapa é o que a API cota.
 */
export function stopCoordinates(
  address: GeoAddress | null,
): { coordinates?: { lat: string; lng: string } } {
  const point = address ? resolveDeliveryPoint(address) : null;
  if (!point) return {};
  return { coordinates: { lat: String(point.lat), lng: String(point.lng) } };
}

export const initialNewOrderForm: NewOrderFormState = {
  senderName: '',
  senderPhone: '',
  recipientName: '',
  recipientPhone: '',
  pickupAddress: '',
  deliveryAddress: '',
  pickupContactName: '',
  pickupContactPhone: '',
  city: 'BR CWB' as LalamoveCityCode,
  vehicleType: 'LALAGO',
  remarks: '',
  specialRequests: [],
  isPODEnabled: true,
  internalOrderId: '',
  internalNotes: '',
  scheduleAt: '',
  itemQuantity: '1',
  itemWeight: '',
  itemCategories: [],
  itemHandling: [],
  autoNotifySupplier: false,
  supplierContact: '',
  stalledThreshold: 15,
  requiresPod: true,
  approachRadius: '',
  approachEta: '',
  notifyDeliveryContact: 'inherit',
};
