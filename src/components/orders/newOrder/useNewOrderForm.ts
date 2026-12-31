import { useState } from 'react';
import { type GeoAddress } from '@/hooks/useGeoSearch';
import type { Contact } from '@/hooks/useContacts';
import { validateBrazilianPhone, maskBrazilianPhone, isValidPhoneKind } from '@/lib/masks';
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
import { lerRascunhoPedido } from '@/lib/rascunhoPedido';
import { useRascunhoPedido } from '@/hooks/useRascunhoPedido';
import type { NewOrderFormState, ScheduleValidation, ServerFieldError } from './tipos';

export type PhoneValidation = ReturnType<typeof validateBrazilianPhone>;
export type ApproachValidation = ReturnType<typeof validateApproachRadius>;

/**
 * Estado do formulário de novo pedido: campos, coordenadas escolhidas no
 * autocomplete, erros devolvidos pelo servidor e todos os derivados/validadores
 * que as seções da UI consomem.
 */
export function useNewOrderForm() {
  // UX-120: rascunho retomavel. Lido uma unica vez, na montagem — o rascunho se
  // funde ao estado inicial para campo novo do formulario ganhar o padrao e
  // campo que sumiu do shape ser descartado.
  const [rascunho] = useState(() => lerRascunhoPedido());
  const [form, setForm] = useState<NewOrderFormState>(() =>
    rascunho ? { ...initialNewOrderForm, ...(rascunho.form as Partial<NewOrderFormState>) } : initialNewOrderForm,
  );
  const [serverFieldError, setServerFieldError] = useState<ServerFieldError | null>(null);

  // Etapa 35: coordenada escolhida no autocomplete. A cotação aceita só texto (a
  // Lalamove geocodifica para cobrar a distância), mas quando o operador já escolheu
  // uma sugestão nós mandamos a coordenada real: elimina divergência entre o ponto
  // que o operador viu e o que a API resolveu, e evita cair fora da área de serviço.
  const [pickupGeo, setPickupGeo] = useState<GeoAddress | null>(
    (rascunho?.pickupGeo as GeoAddress | null) ?? null,
  );
  const [deliveryGeo, setDeliveryGeo] = useState<GeoAddress | null>(
    (rascunho?.deliveryGeo as GeoAddress | null) ?? null,
  );

  const updateField = (field: string, value: string | boolean | string[] | number) => {
    // Limpa o erro específico do servidor quando o campo relacionado é editado.
    if (serverFieldError) {
      const relatedByField: Record<string, OrderErrorField> = {
        senderPhone: 'senderPhone',
        recipientPhone: 'recipientPhone',
        scheduleAt: 'schedule',
        pickupAddress: 'address',
        deliveryAddress: 'address',
        vehicleType: 'vehicle',
        city: 'vehicle',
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
    if (serverFieldError?.field === 'specialRequests') setServerFieldError(null);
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
      // O endereco do contato nao traz coordenada: manter a do autocomplete
      // anterior faria a cotacao e o pedido saírem no ponto do endereco antigo.
      // Mesma invariante das outras trocas de texto (SenderSection/CepQuickFill).
      if (contact.address) setPickupGeo(null);
    } else {
      setForm(prev => ({
        ...prev,
        recipientName: contact.name,
        recipientPhone: maskedPhone,
        ...(contact.address ? { deliveryAddress: contact.address } : {}),
      }));
      if (contact.address) setDeliveryGeo(null);
    }
    setServerFieldError(null);
  };

  // UX-122: grava o rascunho com debounce enquanto houver algo digitado.
  const sujo =
    form !== initialNewOrderForm &&
    (JSON.stringify(form) !== JSON.stringify(initialNewOrderForm) || pickupGeo !== null || deliveryGeo !== null);
  const { rascunhoSalvoEm, esquecerRascunho } = useRascunhoPedido({
    form: form as unknown as Record<string, unknown>,
    pickupGeo,
    deliveryGeo,
    ativo: true,
    sujo,
  });

  const resetForm = () => {
    setServerFieldError(null);
    setPickupGeo(null);
    setDeliveryGeo(null);
    setForm(initialNewOrderForm);
    // Pedido criado ou descartado: o rascunho nao pode sobreviver a isso.
    esquecerRascunho();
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

  // Item 553 (AI-B33): o remetente pode ser o fixo da empresa; o destinatario
  // continua exigindo celular porque o SMS de status vai para ele.
  const senderPhoneValidation = validateBrazilianPhone(form.senderPhone);
  const senderPhoneAceita = isValidPhoneKind(senderPhoneValidation, 'landline');
  const recipientPhoneValidation = validateBrazilianPhone(form.recipientPhone);
  const recipientPhoneAceita = isValidPhoneKind(recipientPhoneValidation, 'mobile');
  // Etapa 36: o contato da coleta é opcional — vazio herda do servidor. Só
  // valida quando o operador digitou algo, senão o pedido nunca passaria daqui.
  const pickupContactPhoneValidation =
    form.pickupContactPhone.trim().length === 0
      ? null
      : validateBrazilianPhone(form.pickupContactPhone);
  const pickupContactPhoneAceita =
    pickupContactPhoneValidation === null ||
    isValidPhoneKind(pickupContactPhoneValidation, 'landline');

  const isValid = Boolean(
    form.senderName.trim() &&
      form.recipientName.trim() &&
      form.pickupAddress.trim() &&
      form.deliveryAddress.trim() &&
      scheduleValidation.valid &&
      approachRadiusValidation.valid &&
      approachEtaValidation.valid &&
      senderPhoneAceita &&
      recipientPhoneAceita &&
      pickupContactPhoneAceita,
  );

  return {
    form,
    rascunhoSalvoEm,
    esquecerRascunho,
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
