import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  ATTRIBUTION,
  geoGateway,
  isNotFound,
  toDirectionsResult,
  toFeature,
  toPoints,
  toRouteBody,
} from './mapbox/helpers';
import type {
  MapboxFeature,
  GeocodingResult,
  DirectionsRoute,
  DirectionsResult,
  MatrixResult,
  GeoAddress,
  GeoRoute,
  GeoMatrix,
  GeoStaticImage,
  GeoSnapResult,
  IsochroneResult,
  OptimizationResult,
  MapMatchingResult,
  StaticImageResult,
  TilequeryResult,
} from './mapbox/types';
// ── Hooks ──
/** Forward geocode: text query → list of place features */
export function useMapboxGeocode(query: string, enabled = true) {
  return useQuery<GeocodingResult>({
    queryKey: ['mapbox', 'geocode', query],
    queryFn: async (): Promise<GeocodingResult> => {
      try {
        const addresses = await geoGateway<GeoAddress[]>({
          action: 'geocode',
          address: query,
          country: 'br',
          language: 'pt',
          limit: 5,
        });
        return { features: addresses.map(toFeature), attribution: ATTRIBUTION };
      } catch (e) {
        // GEO_NOT_FOUND é resultado vazio, não falha de busca
        if (isNotFound(e)) return { features: [], attribution: ATTRIBUTION };
        throw e;
      }
    },
    enabled: enabled && query.length >= 3,
    staleTime: 5 * 60_000,
  });
}
/** Reverse geocode: coordinates → place name */
export function useMapboxReverseGeocode(lng: number | null, lat: number | null) {
  return useQuery<GeocodingResult>({
    queryKey: ['mapbox', 'reverse', lng, lat],
    queryFn: async (): Promise<GeocodingResult> => {
      const address = await geoGateway<GeoAddress | null>({
        action: 'reverse',
        lng: lng as number,
        lat: lat as number,
      });
      return { features: address ? [toFeature(address)] : [], attribution: ATTRIBUTION };
    },
    enabled: lng != null && lat != null,
    staleTime: 30 * 60_000,
  });
}
/** Get driving directions between waypoints */
export function useMapboxDirections() {
  return useMutation<
    DirectionsResult,
    Error,
    {
      coordinates: [number, number][];
      profile?: string;
      steps?: boolean;
      alternatives?: boolean;
    }
  >({
    mutationFn: async (params) => {
      const body = toRouteBody(params.coordinates, params.profile);
      const route = await geoGateway<GeoRoute>({
        ...body,
        alternatives: params.alternatives ?? false,
      });
      return toDirectionsResult(route, params.coordinates);
    },
  });
}
/** Distance/duration matrix between multiple points */
export function useMapboxMatrix() {
  return useMutation<
    MatrixResult,
    Error,
    {
      coordinates: [number, number][];
      profile?: string;
    }
  >({
    mutationFn: async (params) => {
      const points = toPoints(params.coordinates);
      const matrix = await geoGateway<GeoMatrix>({
        action: 'matrix',
        origins: points,
        destinations: points,
        traffic: false,
        ...(params.profile ? { profile: params.profile } : {}),
      });
      const asMatrixPoints = points.map((p, i) => ({
        name: String.fromCharCode(65 + i),
        location: [p.lng, p.lat] as [number, number],
      }));
      return {
        // O gateway pode devolver `null` quando o par é inalcançável; a tela já trata.
        distances: matrix.distances_m.map((row) => row.map((v) => v ?? 0)),
        durations: matrix.durations_s.map((row) => row.map((v) => v ?? 0)),
        sources: asMatrixPoints,
        destinations: asMatrixPoints,
      };
    },
  });
}
/** Isochrone (delivery zones) */
export function useMapboxIsochrone() {
  return useMutation<
    IsochroneResult,
    Error,
    { lng: number; lat: number; contours_minutes?: string; profile?: string }
  >({
    mutationFn: (params) => geoGateway<IsochroneResult>({ action: 'isochrone', ...params }),
  });
}
/** Route Optimization (multi-stop TSP/VRP) */
export function useMapboxOptimization() {
  return useMutation<
    OptimizationResult,
    Error,
    {
      coordinates: [number, number][];
      profile?: string;
      source?: string;
      destination?: string;
      roundtrip?: boolean;
      steps?: boolean;
      annotations?: string;
    }
  >({
    mutationFn: (params) =>
      geoGateway<OptimizationResult>({
        action: 'optimization',
        ...params,
      }),
  });
}
/** Map Matching (snap GPS traces to roads) */
export function useMapboxMapMatching() {
  return useMutation<
    MapMatchingResult,
    Error,
    {
      coordinates: [number, number][];
      profile?: string;
      timestamps?: number[];
      radiuses?: number[];
      tidy?: boolean;
      annotations?: string;
    }
  >({
    mutationFn: async (params) => {
      const snap = await geoGateway<GeoSnapResult>({
        action: 'snap',
        points: toPoints(params.coordinates),
        ...(params.timestamps ? { timestamps: params.timestamps } : {}),
        ...(params.radiuses?.[0] ? { radius_m: params.radiuses[0] } : {}),
      });
      // A tela mostra confidence/distância/duração e copia a geometria; o gateway
      // devolve os pontos encaixados, então recompomos o formado de `matchings`.
      return {
        matchings: [
          {
            confidence: snap.confidence ?? 0,
            distance: snap.distance_m ?? 0,
            duration: snap.duration_s ?? 0,
            geometry: {
              type: 'LineString',
              coordinates: (snap.polyline ?? snap.points).map(
                (p) => [p.lng, p.lat] as [number, number],
              ),
            },
            legs: [],
          },
        ],
        tracepoints: snap.points.map((p) => ({
          name: '',
          location: [p.lng, p.lat] as [number, number],
          matchings_index: 0,
          waypoint_index: 0,
        })),
        code: 'Ok',
      };
    },
  });
}
/** Static Map Image */
/** Etapa 107: TTL da imagem estática no cliente — igual ao `CACHE_TTL_S.static` do gateway. */
const STATIC_IMAGE_TTL_MS = 7 * 24 * 60 * 60 * 1000;
export function useMapboxStaticImage() {
  const queryClient = useQueryClient();
  return useMutation<
    StaticImageResult,
    Error,
    {
      lng: number;
      lat: number;
      zoom?: number;
      width?: number;
      height?: number;
      style?: string;
      bearing?: number;
      pitch?: number;
      retina?: boolean;
      markers?: Array<{ lng: number; lat: number; color?: string; label?: string }>;
      path?: [number, number][];
      overlay?: string;
    }
  >({
    mutationFn: async (params) => {
      // Etapa 107: a mesma imagem (mesmos parâmetros) não é pedida duas vezes. O
      // `queryClient` guarda por 7 dias — o mesmo TTL do `geo_cache` no gateway —, então
      // reabrir o preview do pedido reusa o bitmap em vez de pagar edge + provedor de novo.
      const body = {
        action: 'static',
        width: params.width,
        height: params.height,
        style: params.style,
        center: { lat: params.lat, lng: params.lng },
        zoom: params.zoom,
        markers: params.markers?.map((m) => ({
          lat: m.lat,
          lng: m.lng,
          color: m.color,
          label: m.label,
        })),
        path: params.path ? toPoints(params.path) : undefined,
      };
      const img = await queryClient.fetchQuery<GeoStaticImage>({
        queryKey: ['geo', 'static-image', body],
        queryFn: () => geoGateway<GeoStaticImage>(body),
        staleTime: STATIC_IMAGE_TTL_MS,
        gcTime: STATIC_IMAGE_TTL_MS,
      });
      return { image: img.image, width: img.width, height: img.height };
    },
  });
}
/** Tilequery (query features at location) */
export function useMapboxTilequery() {
  return useMutation<
    TilequeryResult,
    Error,
    {
      lng: number;
      lat: number;
      tileset?: string;
      radius?: number;
      limit?: number;
      layers?: string;
    }
  >({
    mutationFn: (params) => geoGateway<TilequeryResult>({ action: 'tilequery', ...params }),
  });
}
/** Imperative geocode call (for non-hook contexts) */
export async function geocodeAddress(query: string): Promise<MapboxFeature[]> {
  try {
    const addresses = await geoGateway<GeoAddress[]>({
      action: 'geocode',
      address: query,
      country: 'br',
      language: 'pt',
      limit: 5,
    });
    return addresses.map(toFeature);
  } catch (e) {
    if (isNotFound(e)) return [];
    throw e;
  }
}
/** Imperative directions call */
export async function getDirections(
  coordinates: [number, number][],
  profile = 'driving-traffic',
): Promise<DirectionsRoute | null> {
  const route = await geoGateway<GeoRoute>(toRouteBody(coordinates, profile));
  return toDirectionsResult(route, coordinates).routes[0] ?? null;
}

export type { MapboxFeature } from './mapbox/types';
export type { GeocodingResult } from './mapbox/types';
export type { DirectionsRoute } from './mapbox/types';
export type { DirectionsResult } from './mapbox/types';
export type { MatrixResult } from './mapbox/types';
export type { GeoPoint } from './mapbox/types';
export type { GeoAddress } from './mapbox/types';
export type { GeoRoute } from './mapbox/types';
export type { GeoMatrix } from './mapbox/types';
export type { GeoStaticImage } from './mapbox/types';
export type { GeoSnapResult } from './mapbox/types';
export type { IsochroneFeature } from './mapbox/types';
export type { IsochroneResult } from './mapbox/types';
export type { OptimizationResult } from './mapbox/types';
export type { MapMatchingResult } from './mapbox/types';
export type { StaticImageResult } from './mapbox/types';
export type { TilequeryFeature } from './mapbox/types';
export type { TilequeryResult } from './mapbox/types';
