import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';

/**
 * Item 597: a pagina `/heatmap` e o relatorio geografico passaram a usar este
 * unico componente. Os testes travam as duas pontas do contrato: as series
 * ligam/desligam as fontes certas e o mapa nao quebra quando uma tela usa so
 * coletas ou so entregas.
 */
const estado = vi.hoisted(() => ({
  fontes: new Map<string, { setData: (d: unknown) => void; dados: unknown[] }>(),
  camadas: [] as string[],
  criarFonte: vi.fn(),
}));

vi.mock('mapbox-gl', () => {
  class MapaFalso {
    on(evento: string, cb: () => void) {
      if (evento === 'load') cb();
    }
    addControl() {}
    getLayer() {
      return {};
    }
    getSource(id: string) {
      return estado.fontes.get(id);
    }
    addSource(id: string) {
      estado.criarFonte(id);
      estado.fontes.set(id, {
        dados: [],
        setData(d: unknown) {
          this.dados.push(d);
          (this as unknown as { dados: unknown[] }).dados = [d];
        },
      });
    }
    addLayer(l: { id: string }) {
      estado.camadas.push(l.id);
    }
    setPaintProperty() {}
    queryRenderedFeatures() {
      return [];
    }
    getCanvas() {
      return { style: { cursor: '' } };
    }
    easeTo() {}
    fitBounds() {}
    remove() {}
  }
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
  return {
    default: { Map: MapaFalso, NavigationControl: class {}, Popup: PopupFalso, LngLatBounds: class { extend() {} }, accessToken: '' },
    Map: MapaFalso,
    NavigationControl: class {},
    Popup: PopupFalso,
    LngLatBounds: class {
      extend() {}
    },
  };
});

vi.mock('@/components/map/hooks/useMapboxToken', () => ({
  useMapboxToken: () => ({ mapboxToken: 'pk.teste', error: null }),
}));

import { GeoHeatmap } from '../GeoHeatmap';

const entregas = [{ lat: -23.5, lng: -46.6, cost: 10, delay: 0 }];
const coletas = [{ lat: -23.4, lng: -46.5, cost: 1, delay: 0 }];

beforeEach(() => {
  estado.fontes.clear();
  estado.camadas.length = 0;
  estado.criarFonte.mockClear();
});

describe('GeoHeatmap — componente único do item 597', () => {
  it('desenha as camadas de calor de entregas e coletas quando as duas séries estão ligadas', () => {
    render(<GeoHeatmap points={entregas} pickupPoints={coletas} series={['coletas', 'entregas']} />);
    expect(estado.camadas).toContain('deliveries-heat');
    expect(estado.camadas).toContain('pickups-heat');
  });

  it('liga só a camada de coletas quando a página escolhe "coletas"', () => {
    render(<GeoHeatmap points={entregas} pickupPoints={coletas} series={['coletas']} />);
    expect(estado.camadas).toContain('pickups-heat');
    expect(estado.fontes.get('deliveries')?.dados.at(-1)).toMatchObject({ features: [] });
  });

  it('mostra o estado vazio de coleta quando a série é só de coletas e não há ponto', () => {
    render(<GeoHeatmap points={entregas} pickupPoints={[]} series={['coletas']} />);
    expect(screen.getByText('Sem coordenadas de coleta para exibir no mapa.')).not.toBeNull();
  });

  it('sem pontos de nenhuma série explica em vez de montar o mapa', () => {
    render(<GeoHeatmap points={[]} pickupPoints={[]} />);
    expect(screen.getByText('Sem coordenadas de entrega para exibir no mapa.')).not.toBeNull();
    expect(estado.criarFonte).not.toHaveBeenCalled();
  });

  it('ignora coordenada inválida (0,0 e NaN) em vez de plotar no Golfo da Guiné', () => {
    render(<GeoHeatmap points={[{ lat: 0, lng: 0, cost: 1, delay: 0 }, { lat: Number.NaN, lng: 1, cost: 1, delay: 0 }]} />);
    expect(screen.getByText('Sem coordenadas de entrega para exibir no mapa.')).not.toBeNull();
  });

  it('mostra a legenda da métrica escolhida quando showLegend não foi desligado', () => {
    render(<GeoHeatmap points={entregas} metric="cost" />);
    expect(screen.getByText('Concentração de custo')).not.toBeNull();
  });

  it('esconde a legenda na página, que já tem o painel de legenda próprio', () => {
    render(<GeoHeatmap points={entregas} metric="cost" showLegend={false} />);
    expect(screen.queryByText('Concentração de custo')).toBeNull();
  });

  it('respeita showClusters=false e não cria a fonte de aglomerados', () => {
    render(<GeoHeatmap points={entregas} showClusters={false} />);
    expect(estado.criarFonte).not.toHaveBeenCalledWith('deliveries-clustered');
  });
});
