import { describe, expect, it, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react';
import { validateApproachEta, validateApproachRadius } from '@/lib/approach';
import { validateBrazilianPhone } from '@/lib/masks';
import { servicesForCity } from '@/lib/lalamoveCatalog';
import { CITY_CODES } from '@/types/lalamove';
import { GuardianSection } from '../GuardianSection';
import { QuotedStep } from '../QuotedStep';
import { SpecialRequestsSection } from '../SpecialRequestsSection';
import {
  initialNewOrderForm,
  itemCategoryOptions,
  stopCoordinates,
  toLocalInputValue,
  vehicleTypesForCity,
} from '../constantes';
import { useNewOrderForm } from '../useNewOrderForm';

function geo(overrides: Partial<Parameters<typeof stopCoordinates>[0]> = {}) {
  return {
    formatted: 'Rua XV de Novembro 1000, Curitiba',
    place_id: 'place-1',
    location: { lat: -25.4296, lng: -49.2713 },
    components: { city: 'Curitiba', state: 'PR' },
    provider: 'google' as const,
    ...overrides,
  };
}

describe('newOrder/constantes', () => {
  it('toLocalInputValue devolve o formato aceito por datetime-local', () => {
    const value = toLocalInputValue(new Date('2026-12-08T13:45:00.000Z'));
    expect(value).toMatch(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/);
  });

  it('vehicleTypesForCity só devolve serviços da praça, com peso e cobertura', () => {
    const options = vehicleTypesForCity('BR CWB');
    expect(options.length).toBeGreaterThan(0);
    expect(options.length).toBe(servicesForCity('BR CWB').length);
    for (const option of options) {
      expect(option.label).toBeTruthy();
      expect(option.description).toContain('kg');
      expect(option.description).toMatch(/× .* m/);
    }
  });

  it('vehicleTypesForCity mostra as dimensões do veículo com a exceção da cidade', () => {
    const cwb = vehicleTypesForCity('BR CWB').find(o => o.value === 'TRUCK330');
    const rio = vehicleTypesForCity('BR RIO').find(o => o.value === 'TRUCK330');
    expect(cwb?.description).toContain('3 × 1,8 × 2 m');
    expect(rio?.description).toContain('2 × 2 × 2,5 m');
  });

  it('stopCoordinates não envia coordenada quando o autocomplete não resolveu', () => {
    expect(stopCoordinates(null)).toEqual({});
    expect(stopCoordinates(geo({ location: null }))).toEqual({});
  });

  it('stopCoordinates manda o ponto do provedor e prioriza o ponto roteável', () => {
    expect(stopCoordinates(geo())).toEqual({
      coordinates: { lat: '-25.4296', lng: '-49.2713' },
    });
    expect(stopCoordinates(geo({ routable_point: { lat: -25.43, lng: -49.27 } }))).toEqual({
      coordinates: { lat: '-25.43', lng: '-49.27' },
    });
  });

  it('as listas de categoria e manuseio do catálogo não ficam vazias', () => {
    expect(itemCategoryOptions.length).toBeGreaterThan(0);
    expect(itemCategoryOptions.every(option => option.label)).toBe(true);
  });
});

describe('useNewOrderForm', () => {
  it('começa inválido e só habilita com remetente, destinatário, endereços e telefones', () => {
    const { result } = renderHook(() => useNewOrderForm());
    expect(result.current.isValid).toBe(false);

    act(() => {
      result.current.updateField('senderName', 'Remetente');
      result.current.updateField('senderPhone', '11999999999');
      result.current.updateField('recipientName', 'Destinatário');
      result.current.updateField('recipientPhone', '11988888888');
      result.current.updateField('pickupAddress', 'Rua A, 100');
      result.current.updateField('deliveryAddress', 'Rua B, 200');
    });

    expect(result.current.isValid).toBe(true);
  });

  it('trocar o veículo ajusta a faixa de peso ao serviço', () => {
    const { result } = renderHook(() => useNewOrderForm());

    act(() => result.current.updateField('vehicleType', 'TRUCK330'));
    expect(result.current.form.itemWeight).toBe('LESS_THAN_300_KG');

    act(() => result.current.updateField('vehicleType', 'LALAGO'));
    expect(result.current.form.itemWeight).toBe('');
  });

  it('trocar de praça nunca deixa um veículo que a cidade não atende', () => {
    const { result } = renderHook(() => useNewOrderForm());
    const outra = CITY_CODES.find(code => code !== 'BR CWB');
    expect(outra).toBeTruthy();

    act(() => result.current.updateField('city', outra!));

    const disponiveis = result.current.availableVehicleTypes.map(option => option.value);
    expect(result.current.form.city).toBe(outra);
    expect(disponiveis).toContain(result.current.form.vehicleType);
  });

  it('toggleSpecialRequest adiciona e remove a mesma solicitação', () => {
    const { result } = renderHook(() => useNewOrderForm());
    act(() => result.current.toggleSpecialRequest('PRIORITY'));
    expect(result.current.form.specialRequests).toEqual(['PRIORITY']);
    act(() => result.current.toggleSpecialRequest('PRIORITY'));
    expect(result.current.form.specialRequests).toEqual([]);
  });

  it('resetForm devolve o formulário ao estado inicial e limpa as coordenadas', () => {
    const { result } = renderHook(() => useNewOrderForm());
    act(() => {
      result.current.updateField('senderName', 'Remetente');
      result.current.setPickupGeo(geo());
    });
    expect(result.current.pickupGeo).not.toBeNull();

    act(() => result.current.resetForm());

    expect(result.current.form).toEqual(initialNewOrderForm);
    expect(result.current.pickupGeo).toBeNull();
  });
});

describe('GuardianSection', () => {
  const baseProps = {
    form: initialNewOrderForm,
    approachRadiusValidation: validateApproachRadius(''),
    approachEtaValidation: validateApproachEta(''),
  };

  it('renderiza os avisos do Guardian e alterna o POD obrigatório', () => {
    const setField = vi.fn();
    render(<GuardianSection {...baseProps} setField={setField} />);

    expect(screen.getByText('LALAMOVE GUARDIAN')).toBeTruthy();

    const checkboxes = screen.getAllByRole('checkbox');
    fireEvent.click(checkboxes[1]);
    expect(setField).toHaveBeenCalledWith('requiresPod', false);
  });

  it('mostra o erro do raio de aproximação quando o valor é inválido', () => {
    const invalido = validateApproachRadius('-5');
    expect(invalido.valid).toBe(false);
    render(
      <GuardianSection
        {...baseProps}
        approachRadiusValidation={invalido}
        setField={vi.fn()}
      />,
    );
    expect(screen.getByRole('alert')).toBeTruthy();
  });
});

describe('SpecialRequestsSection', () => {
  it('avisa quando o veículo não tem solicitação especial', () => {
    render(
      <SpecialRequestsSection
        form={initialNewOrderForm}
        activeService="LALAGO"
        availableSpecialRequests={[]}
        onToggle={vi.fn()}
      />,
    );
    expect(
      screen.getByText('Nenhuma solicitação especial disponível para este veículo.'),
    ).toBeTruthy();
  });

  it('marca e desmarca pelo checkbox', () => {
    const onToggle = vi.fn();
    render(
      <SpecialRequestsSection
        form={initialNewOrderForm}
        activeService="LALAGO"
        availableSpecialRequests={[{ value: 'PRIORITY', label: 'Prioridade', restriction: null }]}
        onToggle={onToggle}
      />,
    );
    expect(screen.getByText('Prioridade')).toBeTruthy();
    fireEvent.click(screen.getByRole('checkbox'));
    expect(onToggle).toHaveBeenCalledWith('PRIORITY');
  });
});

describe('QuotedStep', () => {
  const quotation = {
    quotationId: 'quote-1',
    stopIds: ['s1', 's2'],
    totalFee: '10.00',
    totalFeeCurrency: 'BRL',
    expiresAt: new Date(Date.now() + 5 * 60_000).toISOString(),
  };
  const form = {
    ...initialNewOrderForm,
    pickupAddress: 'Rua A, 100',
    deliveryAddress: 'Rua B, 200',
    senderName: 'Remetente',
    senderPhone: '11999999999',
    recipientName: 'Destinatário',
    recipientPhone: '11988888888',
  };

  it('mostra valor, expiração e endereços da cotação', () => {
    render(
      <QuotedStep
        quotation={quotation}
        form={form}
        error={null}
        priceChange={null}
        onBack={vi.fn()}
        onConfirm={vi.fn()}
        onRequote={vi.fn()}
      />,
    );
    expect(screen.getByText(/10,00/)).toBeTruthy();
    expect(screen.getAllByText(/Expira em/).length).toBeGreaterThan(0);
    expect(screen.getByText('Rua A, 100')).toBeTruthy();
    expect(screen.getByText('Rua B, 200')).toBeTruthy();
  });

  it('leva Voltar, Recotar e Confirmar aos handlers', () => {
    const onBack = vi.fn();
    const onConfirm = vi.fn();
    const onRequote = vi.fn();
    render(
      <QuotedStep
        quotation={quotation}
        form={form}
        error={null}
        priceChange={null}
        onBack={onBack}
        onConfirm={onConfirm}
        onRequote={onRequote}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Voltar' }));
    fireEvent.click(screen.getByRole('button', { name: /Recotar/ }));
    fireEvent.click(screen.getByRole('button', { name: /Confirmar Pedido/ }));
    expect(onBack).toHaveBeenCalled();
    expect(onRequote).toHaveBeenCalled();
    expect(onConfirm).toHaveBeenCalled();
  });

  it('mostra a mudança de preço detectada na revalidação', () => {
    render(
      <QuotedStep
        quotation={quotation}
        form={form}
        error={null}
        priceChange={{ from: '10.00', to: '12.00' }}
        onBack={vi.fn()}
        onConfirm={vi.fn()}
        onRequote={vi.fn()}
      />,
    );
    expect(screen.getByText(/O preço mudou na revalidação/)).toBeTruthy();
  });
});

describe('QA-239 — CEP resolvido invalida a coordenada anterior', () => {
  // O CEP devolve outro endereco: manter o ponto do autocomplete faria a
  // cotacao sair do endereco anterior (A-063).
  const propsBase = {
    form: {
      ...initialNewOrderForm,
      senderName: 'Remetente',
      senderPhone: '11999999999',
      recipientName: 'Destinatario',
      recipientPhone: '11988888888',
      pickupAddress: 'Rua Antiga, 10',
      deliveryAddress: 'Rua Antiga, 20',
    },
    setField: vi.fn(),
    validation: validateBrazilianPhone('11999999999'),
    serverFieldError: null,
    onApplyContact: vi.fn(),
  };

  function comQuery(ui: React.ReactElement) {
    const cliente = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    return render(<QueryClientProvider client={cliente}>{ui}</QueryClientProvider>);
  }

  it('coleta: contato do responsavel pelas entregas chega ao formulario', async () => {
    vi.resetModules();
    const { SenderSection: Secao } = await import('../SenderSection');
    const setField = vi.fn();
    comQuery(<Secao {...propsBase} pickupGeo={null} setPickupGeo={vi.fn()} setField={setField} />);
    // Etapa 36: sem estes campos o pedido saia sem responsavel pela coleta e o
    // aviso "motorista a caminho" nao tinha destinatario.
    fireEvent.change(screen.getByLabelText(/Whats dele/i), { target: { value: '41988887777' } });
    expect(setField).toHaveBeenCalledWith('pickupContactPhone', '(41) 98888-7777');
    fireEvent.change(screen.getByLabelText(/Responsável pela coleta/i), { target: { value: 'Maria' } });
    expect(setField).toHaveBeenCalledWith('pickupContactName', 'Maria');
  });

  it('coleta: onResolved do CEP grava o endereco e limpa pickupGeo', async () => {
    vi.resetModules();
    vi.doMock('../../CepQuickFill', () => ({
      CepQuickFill: ({ onResolved }: { onResolved: (f: string) => void }) => (
        <button type="button" onClick={() => onResolved('Rua Nova, 500 - Curitiba/PR')}>
          resolver-cep
        </button>
      ),
    }));
    const { SenderSection: Secao } = await import('../SenderSection');
    const setPickupGeo = vi.fn();
    const setField = vi.fn();
    comQuery(
      <Secao {...propsBase} setField={setField} pickupGeo={geo()} setPickupGeo={setPickupGeo} />,
    );
    fireEvent.click(screen.getByText('resolver-cep'));
    expect(setField).toHaveBeenCalledWith('pickupAddress', 'Rua Nova, 500 - Curitiba/PR');
    expect(setPickupGeo).toHaveBeenCalledWith(null);
    vi.doUnmock('../../CepQuickFill');
  });

  it('entrega: onResolved do CEP grava o endereco e limpa deliveryGeo', async () => {
    vi.resetModules();
    vi.doMock('../../CepQuickFill', () => ({
      CepQuickFill: ({ onResolved }: { onResolved: (f: string) => void }) => (
        <button type="button" onClick={() => onResolved('Rua Nova, 600 - Curitiba/PR')}>
          resolver-cep
        </button>
      ),
    }));
    const { RecipientSection: Secao } = await import('../RecipientSection');
    const setDeliveryGeo = vi.fn();
    const setField = vi.fn();
    comQuery(
      <Secao
        {...propsBase}
        setField={setField}
        pickupGeo={null}
        deliveryGeo={geo()}
        setDeliveryGeo={setDeliveryGeo}
      />,
    );
    fireEvent.click(screen.getByText('resolver-cep'));
    expect(setField).toHaveBeenCalledWith('deliveryAddress', 'Rua Nova, 600 - Curitiba/PR');
    expect(setDeliveryGeo).toHaveBeenCalledWith(null);
    vi.doUnmock('../../CepQuickFill');
  });
});