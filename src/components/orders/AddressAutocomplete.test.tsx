import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { AddressAutocomplete } from './AddressAutocomplete';

const invokeMock = vi.fn();
const orderQueryMock = vi.fn();

vi.mock('@/integrations/supabase/client', () => ({
  supabase: {
    functions: { invoke: (...a: unknown[]) => invokeMock(...a) },
    from: (...a: unknown[]) => orderQueryMock(...a),
  },
}));

const externalDataConfig = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/external-data-config', () => ({ isExternalDataEnabled: () => externalDataConfig.on }));

vi.mock('sonner', () => ({ toast: { error: vi.fn(), warning: vi.fn(), success: vi.fn() } }));

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function noOrders() {
  orderQueryMock.mockReturnValue({
    select: () => ({
      gte: () => ({
        order: () => ({ limit: () => Promise.resolve({ data: [], error: null }) }),
      }),
    }),
  });
}

function httpError(status: number) {
  return { data: null, error: { context: { status } } };
}

describe('AddressAutocomplete — estados de falha (etapa 40)', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    orderQueryMock.mockReset();
    noOrders();
  });

  it('429 mostra "limite atingido" e oferece seguir com o endereço digitado', async () => {
    invokeMock.mockResolvedValue(httpError(429));
    const onUseTypedAddress = vi.fn();
    render(
      <AddressAutocomplete value="" onChange={() => {}} onUseTypedAddress={onUseTypedAddress} />,
      { wrapper },
    );

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Rua Sem Retorno' } });

    await waitFor(() => expect(screen.getByText('Limite de busca atingido')).toBeTruthy());
    fireEvent.click(screen.getByRole('button', { name: /usar o endereço como digitado/i }));
    expect(onUseTypedAddress).toHaveBeenCalledWith('Rua Sem Retorno');
  });

  it('erro sem status (rede) tem mensagem distinta do 429', async () => {
    invokeMock.mockResolvedValue({ data: null, error: new Error('network down') });
    render(<AddressAutocomplete value="" onChange={() => {}} />, { wrapper });

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Rua Sem Retorno' } });

    await waitFor(() => expect(screen.getByText('Busca indisponível')).toBeTruthy());
  });

  it('sem resultado e sem falha sugere incluir número ou CEP', async () => {
    invokeMock.mockResolvedValue({ data: [], error: null });
    render(<AddressAutocomplete value="" onChange={() => {}} />, { wrapper });

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Rua Inexistente' } });

    await waitFor(() => expect(screen.getByText(/Nenhum resultado para/)).toBeTruthy());
    expect(screen.getByText(/incluir o número do imóvel ou o CEP/i)).toBeTruthy();
  });
});

describe('AddressAutocomplete — endereços frequentes (etapa 41)', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    orderQueryMock.mockReset();
  });

  it('mostra endereço já usado antes de qualquer chamada ao provedor', async () => {
    orderQueryMock.mockReturnValue({
      select: () => ({
        gte: () => ({
          order: () => ({
            limit: () => Promise.resolve({
              data: [
                { pickup_address: 'Av. Paulista, 1000', pickup_latitude: -23.5629, pickup_longitude: -46.6544, delivery_address: null, delivery_latitude: null, delivery_longitude: null },
                { pickup_address: 'Av. Paulista, 1000', pickup_latitude: -23.5629, pickup_longitude: -46.6544, delivery_address: null, delivery_latitude: null, delivery_longitude: null },
              ],
              error: null,
            }),
          }),
        }),
      }),
    });
    const onCoordinatesChange = vi.fn();
    render(
      <AddressAutocomplete value="" onChange={() => {}} onCoordinatesChange={onCoordinatesChange} />,
      { wrapper },
    );

    fireEvent.focus(screen.getByRole('combobox'));

    await waitFor(() => expect(screen.getByText('Já usados (1)')).toBeTruthy());
    fireEvent.click(screen.getByText('Av. Paulista, 1000'));

    expect(onCoordinatesChange).toHaveBeenCalledWith(-23.5629, -46.6544);
    expect(invokeMock).not.toHaveBeenCalled();
  });
});

describe('AddressAutocomplete — onAddressSelected (etapa 34)', () => {
  const suggestion = [
    { id: 'place.abc', main_text: 'Rua XV de Novembro, 500', secondary_text: 'Centro, Curitiba - PR', type: 'address' },
  ];

  beforeEach(() => {
    invokeMock.mockReset();
    orderQueryMock.mockReset();
    noOrders();
  });

  it('entrega o endereço resolvido com place_id, componentes e precisão', async () => {
    invokeMock.mockImplementation((_fn: string, opts: { body: { action: string } }) => {
      if (opts.body.action === 'autocomplete') return Promise.resolve({ data: suggestion, error: null });
      return Promise.resolve({
        data: {
          formatted: 'Rua XV de Novembro, 500 - Centro, Curitiba - PR',
          place_id: 'place.abc',
          location: { lat: -25.4296, lng: -49.2712 },
          components: { street: 'Rua XV de Novembro', number: '500', city: 'Curitiba', state: 'PR', postal_code: '80020-310', country: 'BR' },
          provider: 'google',
          precision: 'exact',
        },
        error: null,
      });
    });

    const onAddressSelected = vi.fn();
    render(
      <AddressAutocomplete value="" onChange={() => {}} onAddressSelected={onAddressSelected} />,
      { wrapper },
    );

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Rua XV de Novembro' } });
    await waitFor(() => expect(screen.getByText('Rua XV de Novembro, 500')).toBeTruthy());
    fireEvent.click(screen.getByText('Rua XV de Novembro, 500'));

    await waitFor(() => expect(onAddressSelected).toHaveBeenCalledTimes(1));
    const emitted = onAddressSelected.mock.calls[0][0];
    expect(emitted.place_id).toBe('place.abc');
    expect(emitted.location).toEqual({ lat: -25.4296, lng: -49.2712 });
    expect(emitted.components.number).toBe('500');
    expect(emitted.precision).toBe('exact');
    expect(emitted.provider).toBe('google');
  });

  it('emite o endereço mesmo sem coordenada, deixando o consumidor decidir', async () => {
    invokeMock.mockImplementation((_fn: string, opts: { body: { action: string } }) => {
      if (opts.body.action === 'autocomplete') return Promise.resolve({ data: suggestion, error: null });
      return Promise.resolve({
        data: {
          formatted: 'Rua XV de Novembro, 500 - Centro, Curitiba - PR',
          place_id: 'place.abc',
          location: null,
          components: { street: 'Rua XV de Novembro', number: '500', city: 'Curitiba' },
          provider: 'google',
          precision: 'unknown',
        },
        error: null,
      });
    });

    const onAddressSelected = vi.fn();
    const onCoordinatesChange = vi.fn();
    render(
      <AddressAutocomplete value="" onChange={() => {}} onAddressSelected={onAddressSelected} onCoordinatesChange={onCoordinatesChange} />,
      { wrapper },
    );

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Rua XV de Novembro' } });
    await waitFor(() => expect(screen.getByText('Rua XV de Novembro, 500')).toBeTruthy());
    fireEvent.click(screen.getByText('Rua XV de Novembro, 500'));

    await waitFor(() => expect(onAddressSelected).toHaveBeenCalledTimes(1));
    expect(onAddressSelected.mock.calls[0][0].location).toBeNull();
    // Sem ponto não se inventa coordenada: nunca [0,0].
    expect(onCoordinatesChange).not.toHaveBeenCalled();
  });
});

describe('AddressAutocomplete — origem do resultado (etapa 316 do plano Mapbox)', () => {
  beforeEach(() => {
    invokeMock.mockReset();
    orderQueryMock.mockReset();
    noOrders();
  });

  it('rotula cada sugestao com o provedor que respondeu', async () => {
    // `auto` alterna entre Google e Mapbox na mesma sessao de busca: sem o
    // rotulo nao da para saber qual provedor respondeu (nem conferir a fatura).
    invokeMock.mockResolvedValue({
      data: [
        { id: 'google:1', main_text: 'Rua Google', secondary_text: 'Curitiba', type: 'address', provider: 'google' },
        { id: 'mapbox:2', main_text: 'Rua Mapbox', secondary_text: 'Curitiba', type: 'address', provider: 'mapbox' },
      ],
      error: null,
    });

    render(<AddressAutocomplete value="" onChange={() => {}} />, { wrapper });

    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Rua XV' } });

    await waitFor(() => expect(screen.getByText('Rua Google')).toBeTruthy());
    expect(screen.getByText('GOOGLE')).toBeTruthy();
    expect(screen.getByText('MAPBOX')).toBeTruthy();
  });
});

describe('AddressAutocomplete — endereco ja conhecido (etapa 231)', () => {
  /** `useFrequentAddresses` le pedidos; o componente so mostra o bloco a partir de 3 caracteres. */
  const linha = {
    pickup_address: 'Rua XV de Novembro, 100',
    pickup_latitude: -25.4284,
    pickup_longitude: -49.2733,
    delivery_address: null,
    delivery_latitude: null,
    delivery_longitude: null,
  };

  function pedidos(data: unknown[]) {
    orderQueryMock.mockReturnValue({
      select: () => ({
        gte: () => ({
          order: () => ({ limit: () => Promise.resolve({ data, error: null }) }),
        }),
      }),
    });
  }

  async function digitar(texto: string) {
    const campo = screen.getByRole('combobox');
    fireEvent.focus(campo);
    fireEvent.change(campo, { target: { value: texto } });
  }

  beforeEach(() => {
    invokeMock.mockReset();
    orderQueryMock.mockReset();
    invokeMock.mockResolvedValue({ data: { results: [] }, error: null });
  });

  it('escolher em "Ja usados" entrega a coordenada ja gravada ao formulario', async () => {
    pedidos([linha]);
    const onAddressSelected = vi.fn();
    render(
      <AddressAutocomplete value="" onChange={() => {}} onAddressSelected={onAddressSelected} />,
      { wrapper },
    );

    await digitar('Rua XV');
    const opcao = await screen.findByRole('option', { name: /Rua XV de Novembro, 100/ });
    fireEvent.click(opcao);

    // Sem a coordenada o pedido sai so com texto e a Lalamove refaz a localizacao.
    expect(onAddressSelected).toHaveBeenCalledWith(
      expect.objectContaining({
        formatted: 'Rua XV de Novembro, 100',
        location: { lat: -25.4284, lng: -49.2733 },
      }),
    );
  });

  it('o ponto emitido nao e apagado pelo onChange do proprio campo', async () => {
    // O dialogo de pedido zera o geo quando o texto recebido difere do `formatted`.
    pedidos([linha]);
    const recebido: { texto?: string; geo?: { formatted: string } } = {};
    const onChange = vi.fn((v: string) => { recebido.texto = v; });
    const onAddressSelected = vi.fn((g: { formatted: string }) => { recebido.geo = g; });
    render(
      <AddressAutocomplete value="" onChange={onChange} onAddressSelected={onAddressSelected} />,
      { wrapper },
    );

    await digitar('Rua XV');
    const opcao = await screen.findByRole('option', { name: /Rua XV de Novembro, 100/ });
    fireEvent.click(opcao);

    expect(recebido.geo?.formatted).toBe(recebido.texto);
    expect(recebido.geo?.formatted).toBe('Rua XV de Novembro, 100');
  });

  it('escolher no CRM emite o endereco mesmo sem coordenada', async () => {
    // A busca de CRM so roda com o Bitrix configurado.
    externalDataConfig.on = true;
    noOrders();
    invokeMock.mockResolvedValue({
      data: {
        results: [
          {
            id: 'c1',
            source_table: 'companies',
            display_name: 'ACME Comercio Ltda',
            address: 'Rua do CRM, 50',
            full_address: 'Rua do CRM, 50 — São Paulo/SP',
          },
        ],
      },
      error: null,
    });
    const onAddressSelected = vi.fn();
    render(
      <AddressAutocomplete value="" onChange={() => {}} onAddressSelected={onAddressSelected} />,
      { wrapper },
    );

    await digitar('ACME');
    const opcao = await screen.findByRole('option', { name: /ACME Comercio Ltda/ });
    fireEvent.click(opcao);

    expect(onAddressSelected).toHaveBeenCalledWith(
      expect.objectContaining({
        formatted: 'Rua do CRM, 50 — São Paulo/SP',
        location: null,
      }),
    );
    externalDataConfig.on = false;
  });
});

describe('AddressAutocomplete — Esc fecha a lista, nao o wizard (ARIA combobox)', () => {
  const aoLimpar: Array<() => void> = [];
  beforeEach(() => {
    invokeMock.mockReset();
    orderQueryMock.mockReset();
    noOrders();
  });
  afterEach(() => {
    while (aoLimpar.length) aoLimpar.pop()?.();
  });

  /**
   * O `NewOrderDialog` trata `onEscapeKeyDown` e, com dado digitado, pede
   * confirmacao de descarte do pedido (NewOrderDialog.tsx:87). Enquanto o
   * autocomplete nao tratava Esc, quem so queria sumir com as sugestoes levava
   * esse pedido de descarte. O padrao ARIA de combobox manda o popup fechar
   * primeiro — por isso o evento nao pode subir.
   */
  async function abrirSugestoes() {
    invokeMock.mockResolvedValue({
      data: [{ id: 'mapbox:1', main_text: 'Rua Mapbox', secondary_text: 'Curitiba', type: 'address', provider: 'mapbox' }],
      error: null,
    });
    // O Radix escuta o Esc em `document` (DismissableLayer), nao num wrapper
    // React: o espiao fica no mesmo lugar que o do wizard, para o teste medir a
    // propagacao de verdade.
    const aoSubirEsc = vi.fn();
    document.addEventListener('keydown', aoSubirEsc);
    aoLimpar.push(() => document.removeEventListener('keydown', aoSubirEsc));
    render(<AddressAutocomplete value="" onChange={() => {}} />, { wrapper });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Rua XV' } });
    await waitFor(() => expect(screen.getByText('Rua Mapbox')).toBeTruthy());
    return aoSubirEsc;
  }

  it('com a lista aberta, Esc fecha a lista e NAO sobe para o dialogo', async () => {
    const aoSubirEsc = await abrirSugestoes();

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });

    await waitFor(() => expect(screen.queryByText('Rua Mapbox')).toBeNull());
    expect(aoSubirEsc).not.toHaveBeenCalled();
  });

  it('com a lista fechada, Esc sobe normalmente (o dialogo segue fechando pelo Esc)', async () => {
    const aoSubirEsc = await abrirSugestoes();
    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });
    await waitFor(() => expect(screen.queryByText('Rua Mapbox')).toBeNull());

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Escape' });

    expect(aoSubirEsc).toHaveBeenCalledTimes(1);
  });

  it('outra tecla nao e engolida', async () => {
    const aoSubirEsc = await abrirSugestoes();

    fireEvent.keyDown(screen.getByRole('combobox'), { key: 'Enter' });

    expect(aoSubirEsc).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Rua Mapbox')).toBeTruthy();
  });
});
