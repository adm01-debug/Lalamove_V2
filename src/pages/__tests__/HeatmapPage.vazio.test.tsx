import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const estado = vi.hoisted(() => ({
  dados: { atual: null as null | Record<string, unknown> },
  refetch: vi.fn(),
}));

vi.mock('mapbox-gl', () => {
  class MapaFalso {
    on(evento: string, cb: () => void) {
      if (evento === 'load') cb();
    }
    addControl() {}
    isStyleLoaded() {
      return true;
    }
    remove() {}
    getLayer() {
      return null;
    }
    getSource() {
      return null;
    }
    addSource() {}
    addLayer() {}
    setPaintProperty() {}
    getCanvas() {
      return { style: { cursor: '' } };
    }
    flyTo() {}
    fitBounds() {}
  }
  // Item 597: as camadas e o popup nascem dentro do GeoHeatmap, nao mais na
  // pagina; o mock precisa do Popup e do LngLatBounds para o mapa subir.
  class PopupFalso {
    setLngLat() {
      return this;
    }
    setHTML() {
      return this;
    }
    addTo() {
      return this;
    }
  }
  class BoundsFalso {
    extend() {
      return this;
    }
  }
  return {
    default: {
      Map: MapaFalso,
      NavigationControl: class {},
      Popup: PopupFalso,
      LngLatBounds: BoundsFalso,
      accessToken: '',
    },
    Map: MapaFalso,
    NavigationControl: class {},
    Popup: PopupFalso,
    LngLatBounds: BoundsFalso,
  };
});

vi.mock('@/components/map/hooks/useMapboxToken', () => ({
  useMapboxToken: () => ({ mapboxToken: 'pk.teste', error: null }),
}));

vi.mock('@/hooks/useDeliveryHeatmapData', () => ({
  useDeliveryHeatmapData: () => ({
    data: estado.dados.atual,
    isLoading: false,
    isError: false,
    refetch: estado.refetch,
  }),
}));

import { HeatmapPage } from '../HeatmapPage';

function dadosVazios() {
  return {
    pickupPoints: [],
    deliveryPoints: [],
    stats: { totalDeliveries: 0, completedDeliveries: 0, topRegions: [] },
  };
}

function renderPagina() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <HeatmapPage />
    </QueryClientProvider>,
  );
}

describe('HeatmapPage — item 747 (A-FE-24)', () => {
  beforeEach(() => {
    estado.dados.atual = dadosVazios();
  });

  it('periodo sem entregas explica o mapa vazio em vez de mostrar so o mapa', () => {
    renderPagina();
    expect(screen.getByText('Nenhuma entrega no período')).not.toBeNull();
    expect(
      screen.getByText('Não há coletas nem entregas registradas nos últimos 30 dias.'),
    ).not.toBeNull();
  });

  it('com pontos no periodo o estado vazio nao aparece', () => {
    estado.dados.atual = {
      pickupPoints: [{ latitude: -23.5, longitude: -46.6, weight: 1 }],
      deliveryPoints: [],
      stats: { totalDeliveries: 1, completedDeliveries: 0, topRegions: [] },
    };
    renderPagina();
    expect(screen.queryByText('Nenhuma entrega no período')).toBeNull();
  });
});
