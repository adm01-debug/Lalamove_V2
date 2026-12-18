import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

const autocompleteState = {
  suggestions: [] as Array<{
    id: string;
    main_text: string;
    secondary_text: string;
    type: string;
    provider: string;
  }>,
  isLoading: false,
  isError: false,
  error: null,
  retrieve: vi.fn(),
  debouncedInput: '',
};
const geocodeState: {
  data: unknown;
  isFetching: boolean;
  isError: boolean;
  error: unknown;
} = { data: undefined, isFetching: false, isError: false, error: null };
const placeDetailsState = { mutate: vi.fn(), data: null as unknown, isPending: false };
const routeState = { mutate: vi.fn(), data: undefined as unknown, isPending: false };
const matrixState = { mutate: vi.fn(), data: undefined as unknown, isPending: false };

vi.mock('@/hooks/useGeo', () => ({
  useGeoAutocomplete: () => autocompleteState,
  useGeocode: () => geocodeState,
  useGeoPlaceDetails: () => placeDetailsState,
  useRoute: () => routeState,
  useMatrix: () => matrixState,
}));

vi.mock('sonner', () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

import { GeocodingTab } from '../GeocodingTab';
import { RouteTab } from '../RouteTab';

describe('GeocodingTab', () => {
  beforeEach(() => {
    autocompleteState.suggestions = [];
    autocompleteState.retrieve.mockReset();
    geocodeState.data = undefined;
    geocodeState.isFetching = false;
    geocodeState.isError = false;
  });

  it('mostra a sugestao escolhida com as coordenadas retornadas pelo provedor', async () => {
    autocompleteState.suggestions = [
      {
        id: 'mapbox:1',
        main_text: 'Avenida Paulista, 1000',
        secondary_text: 'São Paulo, SP',
        type: 'address',
        provider: 'mapbox',
      },
    ];
    autocompleteState.retrieve.mockResolvedValue({
      formatted: 'Avenida Paulista, 1000, São Paulo, SP',
      place_id: 'mapbox:1',
      location: { lat: -23.5613, lng: -46.656 },
      components: {},
      precision: 'exact',
      provider: 'mapbox',
    });

    render(<GeocodingTab />);
    fireEvent.change(screen.getByLabelText('Endereço'), { target: { value: 'Avenida Paulista' } });

    expect(screen.getByRole('list', { name: 'Sugestões de endereço' })).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: /Avenida Paulista, 1000/ }));

    await waitFor(() => expect(autocompleteState.retrieve).toHaveBeenCalledWith('mapbox:1'));
    expect(await screen.findByText('Avenida Paulista, 1000, São Paulo, SP')).toBeTruthy();
    expect(screen.getByText(/Lat -23\.561300 · Lng -46\.656000/)).toBeTruthy();
    expect(screen.getByText('Precisão: Exata')).toBeTruthy();
  });

  it('lista os resultados da geocodificacao direta ao clicar em Buscar coordenadas', async () => {
    geocodeState.data = [
      {
        formatted: 'Rua XV de Novembro, 100, Curitiba, PR',
        place_id: 'mapbox:2',
        location: { lat: -25.429, lng: -49.271 },
        components: {},
        precision: 'high',
        provider: 'mapbox',
      },
    ];
    render(<GeocodingTab />);
    fireEvent.change(screen.getByLabelText('Endereço'), {
      target: { value: 'Rua XV de Novembro, 100' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Buscar coordenadas/ }));

    expect(screen.getByText('Rua XV de Novembro, 100, Curitiba, PR')).toBeTruthy();
    expect(screen.getByText('1 resultado(s) para "Rua XV de Novembro, 100"')).toBeTruthy();
  });
});

describe('RouteTab', () => {
  beforeEach(() => {
    routeState.mutate.mockReset();
    routeState.data = undefined;
    matrixState.mutate.mockReset();
    matrixState.data = undefined;
  });

  it('envia origem e destino no formato do gateway (lat/lng) ao calcular a rota', () => {
    render(<RouteTab />);
    fireEvent.click(screen.getByRole('button', { name: /Calcular rota/ }));

    expect(routeState.mutate).toHaveBeenCalledTimes(1);
    const [vars] = routeState.mutate.mock.calls[0];
    expect(vars.origin).toEqual({ lat: -23.5629, lng: -46.6544 });
    expect(vars.destination).toEqual({ lat: -23.5505, lng: -46.625 });
    expect(vars.waypoints).toEqual([]);
    expect(vars.profile).toBe('driving-traffic');
  });

  it('mostra distancia, duracao e trechos quando a rota volta', () => {
    routeState.data = {
      polyline: [],
      distance_m: 3200,
      duration_s: 900,
      legs: [{ distance_m: 3200, duration_s: 900 }],
      provider: 'google',
      profile: 'driving-traffic',
    };

    render(<RouteTab />);
    expect(screen.getByText('3.2 km')).toBeTruthy();
    expect(screen.getByText('15 min')).toBeTruthy();
    expect(screen.getByText('Trecho 1: 3.2 km · 15 min')).toBeTruthy();
    expect(screen.getByText('Provedor: google')).toBeTruthy();
  });

  it('monta a matriz entre todos os pontos configurados', () => {
    render(<RouteTab />);
    fireEvent.click(screen.getByRole('button', { name: /Matriz entre os pontos/ }));

    const [vars] = matrixState.mutate.mock.calls[0];
    expect(vars.origins).toEqual([
      { lat: -23.5629, lng: -46.6544 },
      { lat: -23.5505, lng: -46.625 },
    ]);
    expect(vars.destinations).toEqual(vars.origins);
  });
});
