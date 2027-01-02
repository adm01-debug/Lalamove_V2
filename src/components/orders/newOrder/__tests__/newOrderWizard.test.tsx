import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, renderHook, screen } from '@testing-library/react';
import { validateBrazilianPhone } from '@/lib/masks';
import { useDirtyTracker } from '@/hooks/useDirtyTracker';
import { NewOrderFormView } from '../NewOrderFormView';
import { PASSOS_DO_PEDIDO, TOTAL_DE_PASSOS } from '../passos';
import { initialNewOrderForm, vehicleTypesForCity } from '../constantes';
import type { NewOrderController } from '../useNewOrderController';

function controller(overrides: Partial<NewOrderController> = {}) {
  const base = {
    form: initialNewOrderForm,
    updateField: vi.fn(),
    serverFieldError: null,
    senderPhoneValidation: validateBrazilianPhone(initialNewOrderForm.senderPhone),
    recipientPhoneValidation: validateBrazilianPhone(initialNewOrderForm.recipientPhone),
    pickupGeo: null,
    deliveryGeo: null,
    setPickupGeo: vi.fn(),
    setDeliveryGeo: vi.fn(),
    applyContact: vi.fn(),
    availableVehicleTypes: vehicleTypesForCity('BR CWB'),
    acceptsItem: false,
    weightOptions: [],
    activeService: vehicleTypesForCity('BR CWB')[0].value,
    availableSpecialRequests: [],
    toggleSpecialRequest: vi.fn(),
    scheduleValidation: { valid: true, iso: '', error: '' },
    approachRadiusValidation: { valid: true, value: null },
    approachEtaValidation: { valid: true, value: null },
    isValid: false,
    error: null,
    handleGetQuotation: vi.fn(),
  };
  return { ...base, ...overrides } as unknown as NewOrderController;
}

describe('newOrder/passos (UX-117)', () => {
  it('divide o pedido em 4 etapas com id estavel', () => {
    expect(TOTAL_DE_PASSOS).toBe(4);
    expect(PASSOS_DO_PEDIDO.map(p => p.id)).toEqual(['remetente', 'destinatario', 'rota', 'extras']);
    expect(PASSOS_DO_PEDIDO.every(p => p.titulo && p.descricao)).toBe(true);
  });

  it('etapa de remetente explica cada campo que falta', () => {
    const passo = PASSOS_DO_PEDIDO[0];
    const vazio = initialNewOrderForm;
    expect(passo.bloqueio(controller({
      form: vazio,
      senderPhoneValidation: validateBrazilianPhone(vazio.senderPhone),
    }))).toBe('Informe o nome de quem envia.');

    expect(passo.bloqueio(controller({
      form: { ...vazio, senderName: 'Ana' },
      senderPhoneValidation: validateBrazilianPhone(vazio.senderPhone),
    }))).not.toBeNull();

    expect(passo.bloqueio(controller({
      form: { ...vazio, senderName: 'Ana' },
      senderPhoneValidation: validateBrazilianPhone('41999990000'),
    }))).toBe('Informe o endereco de coleta.');

    expect(passo.bloqueio(controller({
      form: { ...vazio, senderName: 'Ana', pickupAddress: 'Rua XV 1000' },
      senderPhoneValidation: validateBrazilianPhone('41999990000'),
    }))).toBeNull();
  });

  it('etapa de rota exige praca e veiculo disponivel nela', () => {
    const passo = PASSOS_DO_PEDIDO[2];
    expect(passo.bloqueio(controller({ form: { ...initialNewOrderForm, city: '' as never } })))
      .toBe('Escolha a praca da coleta.');
    expect(passo.bloqueio(controller({
      form: { ...initialNewOrderForm, city: 'BR CWB', vehicleType: 'HELICOPTER' as never },
    }))).toBe('Escolha um veiculo disponivel nesta praca.');
    expect(passo.bloqueio(controller({
      form: { ...initialNewOrderForm, city: 'BR CWB', vehicleType: vehicleTypesForCity('BR CWB')[0].value },
    }))).toBeNull();
  });
});

function renderView(
  onCancel: () => void = vi.fn(),
  overrides: Partial<NewOrderController> = {},
) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <NewOrderFormView controller={controller(overrides)} onCancel={onCancel} />
    </QueryClientProvider>,
  );
}

describe('NewOrderFormView em etapas (UX-117)', () => {
  it('abre na etapa 1 de 4 com Continuar bloqueado e o motivo visivel', () => {
    renderView();
    expect(screen.getByText('Passo 1 de 4')).toBeTruthy();
    const continuar = screen.getByRole('button', { name: /continuar/i }) as HTMLButtonElement;
    expect(continuar.disabled).toBe(true);
    expect(continuar.getAttribute('title')).toBe('Informe o nome de quem envia.');
    expect(screen.getByRole('status').textContent).toBe('Informe o nome de quem envia.');
  });

  it('na etapa 1 o botao Cancelar aparece em vez de Voltar', () => {
    const onCancel = vi.fn();
    renderView(onCancel);
    expect(screen.getByRole('button', { name: /cancelar/i })).toBeTruthy();
    expect(screen.queryByRole('button', { name: /voltar/i })).toBeNull();
  });
});

describe('useDirtyTracker (UX-126)', () => {
  it('nao marca sujo enquanto o estado for igual ao inicial', () => {
    const { result, rerender } = renderHook(
      ({ atual }) => useDirtyTracker(atual, initialNewOrderForm),
      { initialProps: { atual: initialNewOrderForm } },
    );
    expect(result.current).toBe(false);
    rerender({ atual: { ...initialNewOrderForm } });
    expect(result.current).toBe(false);
    rerender({ atual: { ...initialNewOrderForm, senderName: 'Ana' } });
    expect(result.current).toBe(true);
    rerender({ atual: initialNewOrderForm });
    expect(result.current).toBe(false);
  });
});

describe('volta da recusa da Lalamove no passo do campo', () => {
  it.each([
    ['address', 1],
    ['recipientPhone', 2],
    ['vehicle', 3],
    ['schedule', 4],
    ['specialRequests', 4],
  ] as const)('campo %s abre o passo %i com o motivo ao lado', (field, passo) => {
    renderView(vi.fn(), { serverFieldError: { field, message: 'Motivo da recusa' } });
    expect(screen.getByText(`Passo ${passo} de 4`)).toBeTruthy();
    expect(screen.getByRole('alert').textContent).toContain('Motivo da recusa');
  });

  it('sem campo identificado comeca no passo 1', () => {
    renderView(vi.fn(), { serverFieldError: { field: null, message: 'x' } });
    expect(screen.getByText('Passo 1 de 4')).toBeTruthy();
  });
});
