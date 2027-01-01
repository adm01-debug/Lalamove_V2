import { useRef, useState } from 'react';
import { supabase } from '@/integrations/supabase/client';
import { toast } from 'sonner';
import { useContacts } from '@/hooks/useContacts';
import type { GeoAddress } from '@/hooks/useGeoSearch';
import { parseOrderError } from '@/lib/orderErrors';
import { mensagemDeErro, parseEdgeError } from '@/lib/edge-error';
import { isValidPhoneKind } from '@/lib/masks';
import { stopCoordinates } from './constantes';
import { publicarUi } from '@/lib/uiChannel';
import type {
  NewOrderFormState,
  PriceChange,
  QuotationResult,
  ScheduleValidation,
  ServerFieldError,
  Step,
} from './tipos';
import type { ApproachValidation, PhoneValidation } from './useNewOrderForm';

// Etapa 10 — margem mínima de validade antes de enviar o pedido.
// Cotações Lalamove v3 duram ~5 min; abaixo desta margem revalidamos.
const QUOTE_SAFETY_MARGIN_MS = 45_000;

/**
 * Item 844: o body do 500 ja diz o ID, mas o `response?.code` nunca era lido
 * porque `data` vem null em resposta nao-2xx. Esta mensagem e usada nos dois
 * caminhos (200 com code e 500 com body).
 */
function mensagemPedidoForaDoBanco(orderId?: string | null): string {
  const id = orderId ? ` ${orderId}` : '';
  return (
    `O pedido${id} foi criado e cobrado na Lalamove, mas nao foi gravado aqui. ` +
    'Avise o suporte com este ID antes de fechar a tela.'
  );
}

interface UseOrderSubmissionArgs {
  form: NewOrderFormState;
  pickupGeo: GeoAddress | null;
  deliveryGeo: GeoAddress | null;
  senderPhoneValidation: PhoneValidation;
  recipientPhoneValidation: PhoneValidation;
  /** Etapa 36: `null`/ausente = operador não informou contato da coleta. */
  pickupContactPhoneValidation?: PhoneValidation | null;
  scheduleValidation: ScheduleValidation;
  approachRadiusValidation: ApproachValidation;
  approachEtaValidation: ApproachValidation;
  acceptsItem: boolean;
  isValid: boolean;
  setServerFieldError: (value: ServerFieldError | null) => void;
  resetForm: () => void;
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/**
 * Cotação e criação do pedido na Lalamove: passos `quoting`/`quoted`/`creating`/`done`,
 * revalidação automática da cotação (Etapa 10), idempotência contra duplo clique e
 * aproveitamento de contatos (destinatário/remetente) após o sucesso.
 */
export function useOrderSubmission({
  form,
  pickupGeo,
  deliveryGeo,
  senderPhoneValidation,
  recipientPhoneValidation,
  pickupContactPhoneValidation = null,
  scheduleValidation,
  approachRadiusValidation,
  approachEtaValidation,
  acceptsItem,
  isValid,
  setServerFieldError,
  resetForm,
  onOpenChange,
  onSuccess,
}: UseOrderSubmissionArgs) {
  const [step, setStep] = useState<Step>('form');
  const [quotation, setQuotation] = useState<QuotationResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aguardoAprovacao, setAguardoAprovacao] = useState<string | null>(null);
  const [priceChange, setPriceChange] = useState<PriceChange | null>(null);
  // Guarda de idempotência contra duplo clique em "Confirmar Pedido".
  const submittingRef = useRef(false);
  const { upsertContact } = useContacts();

  const isQuotationFresh = (q: QuotationResult | null): boolean => {
    if (!q) return false;
    if (!q.expiresAt) return false;
    const target = Date.parse(q.expiresAt);
    if (Number.isNaN(target)) return false;
    return target - Date.now() > QUOTE_SAFETY_MARGIN_MS;
  };

  // Cotação bruta — usada tanto pelo passo 1 quanto pela revalidação automática.
  const requestQuotation = async (): Promise<QuotationResult> => {
    const { data, error: fnError } = await supabase.functions.invoke('lalamove-api', {
      body: {
        action: 'quotation',
        serviceType: form.vehicleType,
        language: 'pt_BR',
        // NUNCA enviar coordenadas placeholder: a Lalamove responde 422
        // ERR_OUT_OF_SERVICE_AREA para lat/lng 0,0 (verificado em producao
        // 21/11/2026) e nenhuma cotacao da interface era concluida. Sem
        // geocodificacao no formulario, enviamos apenas o endereco — a API
        // resolve e devolve as coordenadas reais na cotacao.
        stops: [
          { address: form.pickupAddress.trim(), ...stopCoordinates(pickupGeo) },
          { address: form.deliveryAddress.trim(), ...stopCoordinates(deliveryGeo) },
        ],
        ...(form.specialRequests.length > 0 && { specialRequests: form.specialRequests }),
        ...(scheduleValidation.iso && { scheduleAt: scheduleValidation.iso }),
        // Errata BR: `item` só é processado pelos serviços do catálogo.
        ...(acceptsItem && {
          item: {
            quantity: form.itemQuantity || '1',
            ...(form.itemWeight ? { weight: form.itemWeight } : {}),
            ...(form.itemCategories.length > 0 && { categories: form.itemCategories }),
            ...(form.itemHandling.length > 0 && { handlingInstructions: form.itemHandling }),
          },
        }),
      },
    });

    if (fnError) {
      // Item 844: em resposta nao-2xx o `data` e null, entao o motivo que a edge
      // devolveu no body (ex.: endereco fora da area) se perdia e o operador via
      // apenas "Edge Function returned a non-2xx status code".
      throw new Error(await mensagemDeErro(fnError, 'Nao foi possivel cotar o pedido'));
    }

    const response = typeof data === 'string' ? JSON.parse(data) : data;
    if (response.error) throw new Error(response.error);

    const quotData = response.data?.data || response.data;
    if (!quotData?.quotationId) throw new Error('Resposta inválida da cotação');

    const stops = quotData.stops || [];
    return {
      quotationId: quotData.quotationId,
      stopIds: stops.map((s: { stopId: string }) => s.stopId),
      totalFee: quotData.priceBreakdown?.total || '0',
      totalFeeCurrency: quotData.priceBreakdown?.currency || 'BRL',
      expiresAt: quotData.expiresAt || '',
    };
  };

  const resetAll = () => {
    setStep('form');
    setQuotation(null);
    setError(null);
    setAguardoAprovacao(null);
    setPriceChange(null);
    resetForm();
  };

  // Step 1: Get quotation from Lalamove
  const handleGetQuotation = async () => {
    if (!isValid) return;
    setStep('quoting');
    setError(null);
    setPriceChange(null);

    try {
      const result = await requestQuotation();
      setQuotation(result);
      setStep('quoted');
      toast.success('Cotação recebida!');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro na cotação';
      const parsed = parseOrderError(msg);
      setError(parsed.description);
      setServerFieldError({ field: parsed.field, message: parsed.description });
      setStep('form');
      toast.error(parsed.title, { description: parsed.description });
    }
  };

  // Item 99: o preco novo da recotacao chega no 409, sem `data`. Centralizado
  // porque o mesmo corpo vem como erro HTTP e como 200 com `code`.
  const aplicarPrecoRecotado = (body: Record<string, unknown>) => {
    const novo: QuotationResult = {
      quotationId: String(body.quotationId ?? ''),
      stopIds: Array.isArray(body.stopIds) ? (body.stopIds as string[]) : [],
      totalFee: String(body.totalFee ?? '0'),
      totalFeeCurrency: typeof body.totalFeeCurrency === 'string' ? body.totalFeeCurrency : 'BRL',
      expiresAt: typeof body.expiresAt === 'string' ? body.expiresAt : '',
    };
    setQuotation(novo);
    setPriceChange({ from: String(body.previousTotal ?? '0'), to: novo.totalFee });
    setStep('quoted');
    toast.warning('O preço da cotação mudou', {
      description: 'Revise o novo valor e confirme novamente para criar o pedido.',
    });
  };

  // E407 (DD-13): a corrida ficou pendente de aprovacao da Coordenacao de Logistica
  // (acima do teto ou fora da Grande SP). Nada foi chamado na Lalamove.
  const aguardarAprovacao = (body: Record<string, unknown>) => {
    const motivo = typeof body.error === 'string' && body.error
      ? body.error
      : 'Corrida aguardando aprovação da Coordenação de Logística.';
    setAguardoAprovacao(motivo);
    setStep('quoted');
    toast.warning('Corrida aguardando aprovação', {
      description: motivo,
    });
  };

  // Step 2: Create order from quotation
  const handleCreateOrder = async () => {
    if (!quotation) return;
    // Guarda de idempotência: evita duplo clique criando dois pedidos.
    if (submittingRef.current) return;
    submittingRef.current = true;
    setStep('creating');
    setError(null);
    setAguardoAprovacao(null);

    try {
      // Etapa 10 — revalidação automática da cotação antes de criar o pedido.
      let activeQuotation = quotation;
      // Item 99: `expiresAt` ausente/vazio nao prova cotacao vencida — sem data a
      // edge relê a cotacao na Lalamove. Bloquear aqui impedia pedido legitimo.
      const cotacaoTemData = Boolean(activeQuotation.expiresAt);
      if (cotacaoTemData && !isQuotationFresh(activeQuotation)) {
        const refreshed = await requestQuotation();
        // Item 99: a tela troca a cotacao inteira — com `stopIds` da nova. Antes
        // so o preco era atualizado e o pedido saia com os stops da cotacao velha.
        setQuotation(refreshed);

        const previousFee = Number.parseFloat(activeQuotation.totalFee);
        const newFee = Number.parseFloat(refreshed.totalFee);
        const feeChanged =
          Number.isFinite(previousFee) && Number.isFinite(newFee) && previousFee !== newFee;

        if (feeChanged) {
          // Preço mudou: exige confirmação explícita do novo valor.
          setPriceChange({ from: activeQuotation.totalFee, to: refreshed.totalFee });
          setStep('quoted');
          toast.warning('O preço da cotação mudou', {
            description: 'Revise o novo valor e confirme novamente para criar o pedido.',
          });
          submittingRef.current = false;
          return;
        }

        setPriceChange(null);
        activeQuotation = refreshed;
      }

      const { data, error: fnError } = await supabase.functions.invoke('lalamove-api', {
        body: {
          action: 'order',
          quotationId: activeQuotation.quotationId,
          isPODEnabled: form.isPODEnabled,
          sender: {
            stopId: activeQuotation.stopIds[0],
            name: form.senderName.trim(),
            // Item 553: o remetente pode ser o fixo da empresa.
            phone: isValidPhoneKind(senderPhoneValidation, 'landline')
              ? senderPhoneValidation.e164
              : '',
          },
          recipients: [{
            stopId: activeQuotation.stopIds[1],
            name: form.recipientName.trim(),
            phone: recipientPhoneValidation.valid ? recipientPhoneValidation.e164 : '',
            ...(form.remarks.trim() && { remarks: form.remarks.trim() }),
          }],
          serviceType: form.vehicleType,
          // Item 849: o horario agendado so ia na cotacao. Sem ele aqui a edge nao
          // tem de onde gravar `lalamove_orders.scheduled_at`, e o lembrete ao
          // motorista (auto-notices) e o alerta de atraso nunca disparam.
          ...(scheduleValidation.iso && { scheduleAt: scheduleValidation.iso }),
          metadata: {
            ...(form.internalOrderId.trim() && { internalOrderId: form.internalOrderId.trim() }),
            // Etapa 36 (D1): quem está no balcão para entregar o material recebe
            // "motorista a caminho" e "chegou". Sem isso o aviso só saía quando o
            // CRM já tinha preenchido a coluna — pela tela, nunca.
            ...(form.pickupContactPhone.trim().length > 0 && {
              pickupContactName: form.pickupContactName.trim() || form.senderName.trim(),
              pickupContactPhone: pickupContactPhoneValidation?.valid
                ? pickupContactPhoneValidation.e164
                : '',
            }),
            // Etapa 13/36: o que o autocomplete resolveu (place_id, componentes,
            // precisão, provedor) não tem como a edge redescobrir — o endereço
            // chega lá como texto livre, e geocodificar de novo gastaria chamada
            // paga e poderia cair em outro ponto. Vai junto, só quando existe.
            ...(pickupGeo?.place_id && { pickupPlaceId: pickupGeo.place_id }),
            ...(deliveryGeo?.place_id && { deliveryPlaceId: deliveryGeo.place_id }),
            ...(pickupGeo?.components && { pickupAddressComponents: pickupGeo.components }),
            ...(deliveryGeo?.components && { deliveryAddressComponents: deliveryGeo.components }),
            ...(pickupGeo?.precision && { pickupGeocodePrecision: pickupGeo.precision }),
            ...(deliveryGeo?.precision && { deliveryGeocodePrecision: deliveryGeo.precision }),
            ...(pickupGeo?.provider && { geocodeProvider: pickupGeo.provider }),
            // Guardian Metadata
            autoNotifySupplier: form.autoNotifySupplier,
            supplierContact: form.supplierContact.trim(),
            stalledThresholdMinutes: form.stalledThreshold,
            requiresPod: form.requiresPod,
            // Etapa 90: o backend grava estes em lalamove_orders; o trigger
            // geo_evaluate_tracking usa o valor do pedido e cai em geo_defaults
            // quando vem null. Vazio = herda o padrão global.
            ...(approachRadiusValidation.valid && approachRadiusValidation.value !== null
              && { approachRadiusM: approachRadiusValidation.value }),
            ...(approachEtaValidation.valid && approachEtaValidation.value !== null
              && { approachEtaMin: approachEtaValidation.value }),
            ...(form.notifyDeliveryContact !== 'inherit' && {
              notifyDeliveryContact: form.notifyDeliveryContact === 'yes',
            }),
          },
        },
      });

      const response = typeof data === 'string' ? JSON.parse(data) : data;

      // Etapa 015: a Lalamove pode aceitar o pedido e a gravacao local falhar. O
      // operador NAO pode ver "sucesso" — o pedido existe, foi cobrado e nao esta
      // na lista. O ID vai na mensagem para ele conseguir localizar o chamado.
      if (fnError) {
        const info = await parseEdgeError(fnError);
        if (info?.code === 'ORDER_NOT_PERSISTED') {
          const orderId = typeof info.raw?.orderId === 'string' ? info.raw.orderId : null;
          throw new Error(mensagemPedidoForaDoBanco(orderId));
        }
        // Item 99: 409 nao traz `data`, so o body do erro — sem ler o codigo aqui
        // o preco novo nunca chegava a tela.
        if (info?.code === 'QUOTATION_PRICE_CHANGED') {
          aplicarPrecoRecotado(info.raw ?? {});
          return;
        }
        // E407 (DD-13): acima do teto ou fora da Grande SP a corrida NAO e criada
        // na Lalamove — ela fica pendente ate a Coordenacao de Logistica aprovar.
        // Nada foi cobrado e o contador de chamadas a Lalamove continua zero.
        if (info?.code === 'CORRIDA_AGUARDANDO_APROVACAO') {
          aguardarAprovacao(info.raw ?? {});
          return;
        }
        if (info?.code === 'QUOTATION_EXPIRED') {
          toast.error('A cotação venceu', {
            description: 'Cote novamente para seguir com o pedido.',
          });
          setStep('quoted');
          return;
        }
        throw new Error(await mensagemDeErro(fnError, 'Nao foi possivel criar o pedido'));
      }

      if (response?.code === 'ORDER_NOT_PERSISTED') {
        throw new Error(mensagemPedidoForaDoBanco(response.orderId));
      }

      // Item 99: a edge recotou antes de criar o pedido. Se o preco mudou, nada foi
      // cobrado — mostra o valor novo e pede a confirmacao de novo.
      if (response?.code === 'QUOTATION_PRICE_CHANGED') {
        aplicarPrecoRecotado(response);
        return;
      }

      // E407: mesmo pedido acima do teto, retornado como 200 com code.
      if (response?.code === 'CORRIDA_AGUARDANDO_APROVACAO') {
        aguardarAprovacao(response);
        return;
      }
      if (response.error) {
        throw new Error(response.error);
      }

      setStep('done');
      setPriceChange(null);
      toast.success('Pedido criado com sucesso na Lalamove!');
      // Item 509 (UX-157): avisa as outras abas para recarregarem a lista.
      const pedidoCriado = (response?.data?.data ?? response?.data) as { orderId?: unknown } | undefined;
      publicarUi({
        tipo: 'pedido-criado',
        lalamoveId: typeof pedidoCriado?.orderId === 'string' ? pedidoCriado.orderId : null,
      });

      // Salva/atualiza contatos reutilizáveis (dedup por telefone E.164).
      const senderAceito = isValidPhoneKind(senderPhoneValidation, 'landline');
      if (senderAceito && form.senderName.trim()) {
        void upsertContact({
          name: form.senderName.trim(),
          phoneE164: senderPhoneValidation.e164 as string,
          address: form.pickupAddress.trim() || null,
          kind: 'sender',
        }).catch(() => {/* silencioso: não deve bloquear o fluxo do pedido */});
      }
      if (recipientPhoneValidation.valid && form.recipientName.trim()) {
        void upsertContact({
          name: form.recipientName.trim(),
          phoneE164: recipientPhoneValidation.e164,
          address: form.deliveryAddress.trim() || null,
          kind: 'recipient',
        }).catch(() => {/* silencioso */});
      }

      // Reset after delay
      setTimeout(() => {
        resetAll();
        onOpenChange(false);
        onSuccess();
      }, 1500);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Erro ao criar pedido';
      const parsed = parseOrderError(msg);
      setError(parsed.description);
      setServerFieldError({ field: parsed.field, message: parsed.description });
      // Se o problema for corrigível no formulário, volta para o form; caso contrário mantém no quoted.
      const backToForm = parsed.field === 'senderPhone' || parsed.field === 'recipientPhone' || parsed.field === 'schedule' || parsed.field === 'address';
      setStep(backToForm ? 'form' : 'quoted');
      toast.error(parsed.title, { description: parsed.description });
    } finally {
      submittingRef.current = false;
    }
  };

  return {
    step,
    setStep,
    quotation,
    setQuotation,
    error,
    aguardoAprovacao,
    setError,
    priceChange,
    handleGetQuotation,
    handleCreateOrder,
    resetAll,
  };
}
