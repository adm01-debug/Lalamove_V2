import { describe, it, expect, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { removeRouteLayer, removeMarker, removePointMarkersFor } from '@/components/map/hooks/useMapMarkers';

/**
 * Etapa 152 / M-070: a reconciliação tirava o marcador do pedido encerrado, mas o
 * traçado (source + layer `route-<id>`) e os pinos de coleta/entrega continuavam no mapa.
 */
function fakeMap(opts: { layers?: string[]; sources?: string[] } = {}) {
  const layers = new Set(opts.layers ?? ['route-a']);
  const sources = new Set(opts.sources ?? ['route-a']);
  const order: string[] = [];
  return {
    order,
    getLayer: (id: string) => (layers.has(id) ? { id } : undefined),
    removeLayer: (id: string) => { order.push(`layer:${id}`); layers.delete(id); },
    getSource: (id: string) => (sources.has(id) ? { id } : undefined),
    removeSource: (id: string) => { order.push(`source:${id}`); sources.delete(id); },
    hasLayer: (id: string) => layers.has(id),
    hasSource: (id: string) => sources.has(id),
  };
}

describe('removeRouteLayer', () => {
  it('remove a camada ANTES da source (o Mapbox recusa a ordem inversa)', () => {
    const map = fakeMap();
    expect(removeRouteLayer(map, 'route-a')).toBe(true);
    expect(map.order).toEqual(['layer:route-a', 'source:route-a']);
    expect(map.hasLayer('route-a')).toBe(false);
    expect(map.hasSource('route-a')).toBe(false);
  });

  it('nao explode quando o estilo ja trocou e nada existe', () => {
    const map = fakeMap({ layers: [], sources: [] });
    expect(removeRouteLayer(map, 'route-z')).toBe(true);
    expect(map.order).toEqual([]);
  });

  it('engole o erro quando o estilo esta no meio de uma troca', () => {
    const map = fakeMap();
    map.removeLayer = () => { throw new Error('Style is not done loading'); };
    expect(removeRouteLayer(map, 'route-a')).toBe(false);
  });

  it('sem mapa nao faz nada', () => {
    expect(removeRouteLayer(null, 'route-a')).toBe(false);
  });
});

describe('pinos orfaos de pedido encerrado', () => {
  const marker = () => ({ remove: vi.fn() });

  it('remove pickup, delivery e stopped do pedido que saiu', () => {
    const pickup = marker(); const delivery = marker(); const stopped = marker();
    const markers = new Map<string, { remove(): void }>([
      ['abc-pickup', pickup], ['abc-delivery', delivery], ['stopped-abc', stopped],
      ['outro-pickup', marker()],
    ]);
    expect(removePointMarkersFor(markers, 'abc')).toBe(3);
    expect(pickup.remove).toHaveBeenCalledOnce();
    expect(delivery.remove).toHaveBeenCalledOnce();
    expect(stopped.remove).toHaveBeenCalledOnce();
    expect(markers.has('outro-pickup')).toBe(true);
  });

  it('pedido sem pinos nao quebra', () => {
    expect(removePointMarkersFor(new Map(), 'xyz')).toBe(0);
    expect(removeMarker(new Map(), 'nada')).toBe(false);
  });
});

describe('ligacao no hook (etapa 152)', () => {
  const src = readFileSync(resolve(process.cwd(), 'src/components/map/hooks/useMapMarkers.ts'), 'utf8');

  it('o laco de reconciliacao limpa rota e pinos do id que saiu', () => {
    expect(src).toContain('removePointMarkersFor(pointMarkers.current, id)');
    expect(src).toContain('removeRouteLayer(map, `route-${id}`)');
    expect(src).toContain('routeLines.current.delete(id)');
  });

  // resetMarkers roda no cleanup do efeito de LiveMap, imediatamente antes de map.remove():
  // as camadas somem com o mapa, e o Set precisa voltar vazio para o proximo estilo.
  it('resetMarkers esvazia o Set de rotas (sem deixar id preso)', () => {
    const reset = src.slice(src.indexOf('const resetMarkers = useCallback'), src.indexOf(', []);', src.indexOf('const resetMarkers = useCallback')));
    expect(reset).toContain('routeLines.current.clear()');
    expect(reset).not.toContain('if (routeLines'); // limpeza antiga do efeito; hoje e incondicional
  });
});
