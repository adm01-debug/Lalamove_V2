import { describe, it, expect } from 'vitest';
import { allowedProvidersFor, PROVIDER_FAMILY } from '../useMapProviderPolicy';

describe('allowedProvidersFor', () => {
  it('libera tudo quando a política é off (fail-open)', () => {
    expect(allowedProvidersFor('off')).toEqual(Object.keys(PROVIDER_FAMILY));
  });

  it('restrito a mapbox mantém raster gratuito e tira Google', () => {
    const allowed = allowedProvidersFor('mapbox');
    expect(allowed).toEqual(expect.arrayContaining(['mapbox-dark', 'mapbox-sat', 'osm', 'esri-sat']));
    expect(allowed).not.toContain('google-roadmap');
    expect(allowed).not.toContain('google-3d');
  });

  it('restrito a google mantém raster gratuito e tira Mapbox', () => {
    const allowed = allowedProvidersFor('google');
    expect(allowed).toEqual(expect.arrayContaining(['google-roadmap', 'google-hybrid', 'google-3d', 'osm']));
    expect(allowed).not.toContain('mapbox-dark');
  });

  // Etapa 187: com a chave própria o loader usa `v=weekly`, que não serve `maps3d`.
  it('esconde Google Earth 3D quando há chave própria', () => {
    for (const policy of ['off', 'mapbox', 'google'] as const) {
      expect(allowedProvidersFor(policy, true)).not.toContain('google-3d');
    }
  });

  it('mantém Google Earth 3D no conector gerenciado e quando a chave é desconhecida', () => {
    expect(allowedProvidersFor('google', false)).toContain('google-3d');
    expect(allowedProvidersFor('google')).toContain('google-3d');
  });

  it('esconder o 3D não tira as outras opções do Google', () => {
    const allowed = allowedProvidersFor('google', true);
    expect(allowed).toEqual(expect.arrayContaining(['google-roadmap', 'google-hybrid']));
  });
});