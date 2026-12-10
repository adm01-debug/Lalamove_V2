import { useNewOrderForm } from './useNewOrderForm';
import { useOrderSubmission } from './useOrderSubmission';

interface UseNewOrderControllerArgs {
  onOpenChange: (open: boolean) => void;
  onSuccess: () => void;
}

/**
 * Fachada única do `NewOrderDialog`: estado do formulário + cotação/criação do
 * pedido. As seções de UI recebem apenas as fatias de que precisam.
 */
export function useNewOrderController({ onOpenChange, onSuccess }: UseNewOrderControllerArgs) {
  const formState = useNewOrderForm();
  const submission = useOrderSubmission({
    form: formState.form,
    pickupGeo: formState.pickupGeo,
    deliveryGeo: formState.deliveryGeo,
    senderPhoneValidation: formState.senderPhoneValidation,
    recipientPhoneValidation: formState.recipientPhoneValidation,
    pickupContactPhoneValidation: formState.pickupContactPhoneValidation,
    scheduleValidation: formState.scheduleValidation,
    approachRadiusValidation: formState.approachRadiusValidation,
    approachEtaValidation: formState.approachEtaValidation,
    acceptsItem: formState.acceptsItem,
    isValid: formState.isValid,
    setServerFieldError: formState.setServerFieldError,
    resetForm: formState.resetForm,
    onOpenChange,
    onSuccess,
  });

  return { ...formState, ...submission };
}

export type NewOrderController = ReturnType<typeof useNewOrderController>;
