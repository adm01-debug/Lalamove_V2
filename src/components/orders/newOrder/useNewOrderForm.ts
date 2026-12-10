import { useState } from 'react';
import { type GeoAddress } from '@/hooks/useGeoSearch';
import type { Contact } from '@/hooks/useContacts';
import { validateBrazilianPhone, maskBrazilianPhone } from '@/lib/masks';
import { validateApproachRadius, validateApproachEta } from '@/lib/approach';
import { validateScheduleAt } from '@/lib/lalamoveValidation';
import type { OrderErrorField } from '@/lib/orderErrors';
import {
  ITEM_WEIGHT_RANGES,
  SPECIAL_REQUESTS_BY_SERVICE,
  SPECIAL_REQUEST_CITY_RESTRICTIONS,
  filterValidSpecialRequests,
  isServiceType,
  serviceAcceptsItem,
  serviceAvailableInCity,
  servicesForCity,
} from '@/lib/lalamoveCatalog';
import { humanizeSpecialRequest, humanizeWeightRange } from '@/lib/lalamoveLabels';
import type { LalamoveCityCode, LalamoveServiceType } from '@/types/lalamove';
import { initialNewOrderForm, vehicleTypesForCity } from './constantes';
import type { NewOrderFormState, ScheduleValidation, ServerFieldError } from './tipos';

export type PhoneValidation = ReturnType<typeof validateBrazilianPhone>;
export type ApproachValidation = ReturnType<typeof validateApproachRadius>;

/**
 * Estado do formulário de novo pedido: campos, coordenadas escolhidas no
 * autocomplete, erros devolvidos pelo servidor e todos os derivados/validadores
 * que as seções da UI consomem.
 */
export function useNewOrderForm() {
  const [form, setForm] = useState<NewOrderFormState>(initialNewOrderForm);
  const [serverFieldError, setServerFieldError] = useState<ServerFieldError | null>(null);

  // Etapa 35: coordenada escolhida no autocomplete. A cotação aceita só texto (a
  // Lalamove geocodifica para cobrar a distância), mas quando o operador já escolheu
  // uma sugestão nós mandamos a coordenada real: elimina divergência entre o ponto
  // que o operador viu e o que a API resolveu, e evita cair fora da área de serviço.
  const [pickupGeo, setPickupGeo] = useState<GeoAddress | null>(null);
  const [deliveryGeo, setDeliveryGeo] = useState<GeoAddress | null>(null);

  const updateField = (field: string, value: string | boolean | string[] | number) => {
    // Limpa o erro específico do servidor quando o campo relacionado é editado.
    if (serverFieldError) {
      const relatedByField: Record<string, OrderErrorField> = {
        senderPhone: 'senderPhone',
        recipientPhone: 'recipientPhone',
        scheduleAt: 'schedule',
        pickupAddress: 'address',
        deliveryAddress: 'address',
      };
      if (relatedByField[field] === serverFieldError.field) {
        setServerFieldError(null);
      }
    }
    setForm(prev => {
      const next = { ...prev, [field]: value };
      // Ao trocar o serviço, remove Special Requests e faixas de peso incompatíveis.
      if (field === 'vehicleType' && isServiceType(String(value))) {
        const service = String(value) as LalamoveServiceType;
        next.specialRequests = filterValidSpecialRequests(prev.specialRequests, service, prev.city);
        const ranges = ITEM_WEIGHT_RANGES[service];
        next.itemWeight = ranges && ranges.length > 0 ? ranges[0] : '';
      }
      // Ao trocar de praça, o serviço selecionado pode não existir lá: cai no
      // primeiro disponível em vez de deixar o operador enviar e tomar 422.
      if (field === 'city') {
        const city = String(value) as LalamoveCityCode;
        const current = prev.vehicleType;
        const needsFallback = !isServiceType(current) || !serviceAvailableInCity(current, city);
        const service = needsFallback ? servicesForCity(city)[0] : current;
        if (service) {
          if (needsFallback) {
            next.vehicleType = service;
            const ranges = ITEM_WEIGHT_RANGES[service];
            next.itemWeight = ranges && ranges.length > 0 ? ranges[0] : '';
          }
          // Reaplica as DUAS restrições (serviço + cidade): mesmo quando o
          // serviço continua válido na nova praça, um special request como
          // REFRIGERATED_VEHICLE pode estar restrito a outra cidade
          // (SPECIAL_REQUEST_CITY_RESTRICTIONS) e ficava esquecido no payload.
          next.specialRequests = filterValidSpecialRequests(prev.specialRequests, service, city);
        }
      }
      return next;
    });
  };

  const toggleSpecialRequest = (value: string) => {
    setForm(prev => ({
      ...prev,
      specialRequests: prev.specialRequests.includes(value)
        ? prev.specialRequests.filter(v => v !== value)
        : [...prev.specialRequests, value],
    }));
  };

  const applyContact = (which: 'sender' | 'recipient', contact: Contact) => {
    // Reaproveita telefone já validado (E.164) mascarado para o input BR.
    const localDigits = contact.phone_e164.replace(/^\+55/, '');
    const maskedPhone = maskBrazilianPhone(localDigits);
    if (which === 'sender') {
      setForm(prev => ({
        ...prev,
        senderName: contact.name,
        senderPhone: maskedPhone,
        ...(contact.address ? { pickupAddress: contact.address } : {}),
      }));
    } else {
      setForm(prev => ({
        ...prev,
        recipientName: contact.name,
        recipientPhone: maskedPhone,
        ...(contact.address ? { deliveryAddress: contact.address } : {}),
      }));
    }
    setServerFieldError(null);
  };

  const resetForm = () => {
    setServerFieldError(null);
    setPickupGeo(null);
    setDeliveryGeo(null);
    setForm(initialNewOrderForm);
  };

  const activeService: LalamoveServiceType = isServiceType(form.vehicleType)
    ? form.vehicleType
    : 'LALAGO';

  // Só os veículos que a praça de coleta realmente atende.
  const availableVehicleTypes = vehicleTypesForCity(form.city);

  // Opções válidas de Special Requests para o serviço atualmente selecionado.
  const availableSpecialRequests: { value: string; label: string; restriction: string | null }[] =
    SPECIAL_REQUESTS_BY_SERVICE[activeService].map(code => ({
      value: code,
      label: humanizeSpecialRequest(code),
      restriction: SPECIAL_REQUEST_CITY_RESTRICTIONS[code]
        ? `Somente ${SPECIAL_REQUEST_CITY_RESTRICTIONS[code].join(', ')}`
        : null,
    }));

  // `deliveryItemSpecification` só é processado por alguns serviços (errata BR).
  const acceptsItem = serviceAcceptsItem(activeService);
  const weightOptions = (ITEM_WEIGHT_RANGES[activeService] ?? []).map(value => ({
    value,
    label: humanizeWeightRange(value),
  }));

  // Janela do agendamento (30min a 30 dias) vem de `src/lib/lalamoveValidation.ts`:
  // fonte única já testada, em vez de reimplementar a regra na tela.
  const scheduleValidation: ScheduleValidation = validateScheduleAt(form.scheduleAt);

  // Validação E.164 dos telefones (Lalamove v3 exige celular BR válido).
  // O gatilho de aviso "motorista chegando" compara a distancia com o raio; um
  // valor negativo torna a condicao impossivel e o aviso nunca sai.
  const approachRadiusValidation = validateApproachRadius(form.approachRadius);
  const approachEtaValidation = validateApproachEta(form.approachEta);

  const senderPhoneValidation = validateBrazilianPhone(form.senderPhone);
  const recipientPhoneValidation = validateBrazilianPhone(form.recipientPhone);
  // Etapa 36: o contato da coleta é opcional — vazio herda do servidor. Só
  // valida quando o operador digitou algo, senão o pedido nunca passaria daqui.
  const pickupContactPhoneValidation =
    form.pickupContactPhone.trim().length === 0
      ? null
      : validateBrazilianPhone(form.pickupContactPhone);

  const isValid = Boolean(
    form.senderName.trim() &&
      form.recipientName.trim() &&
      form.pickupAddress.trim() &&
      form.deliveryAddress.trim() &&
      scheduleValidation.valid &&
      approachRadiusValidation.valid &&
      approachEtaValidation.valid &&
      senderPhoneValidation.valid &&
      recipientPhoneValidation.valid &&
      (pickupContactPhoneValidation === null || pickupContactPhoneValidation.valid),
  );

  return {
    form,
    updateField,
    toggleSpecialRequest,
    applyContact,
    resetForm,
    serverFieldError,
    setServerFieldError,
    pickupGeo,
    setPickupGeo,
    deliveryGeo,
    setDeliveryGeo,
    activeService,
    availableVehicleTypes,
    availableSpecialRequests,
    acceptsItem,
    weightOptions,
    scheduleValidation,
    approachRadiusValidation,
    approachEtaValidation,
    senderPhoneValidation,
    recipientPhoneValidation,
    pickupContactPhoneValidation,
    isValid,
  };
}
