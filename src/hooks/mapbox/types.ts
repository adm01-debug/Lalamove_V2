/** Contrato do geo-gateway: espelha `supabase/functions/geo-gateway/providers/types.ts`.
 * O front nao importa a edge (Deno) — duplicacao minima dos campos consumidos.
 */

export interface MapboxFeature {
  id: string;
  place_name: string;
  text: string;
  address?: string;
  center: [number, number]; // [lng, lat]
  place_type: string[];
  geometry: { type: string; coordinates: [number, number] };
  context?: Array<{ id: string; text: string }>;
  properties?: Record<string, unknown>;
}

export interface GeocodingResult {
  features: MapboxFeature[];
  attribution: string;
}

export interface DirectionsRoute {
  distance: number; // meters
  duration: number; // seconds
  geometry: {
    type: string;
    coordinates: [number, number][];
  };
  legs: Array<{
    distance: number;
    duration: number;
    steps?: Array<{
      maneuver: { instruction: string };
      distance: number;
      duration: number;
    }>;
  }>;
}

export interface DirectionsResult {
  routes: DirectionsRoute[];
  waypoints: Array<{ name: string; location: [number, number] }>;
}

export interface MatrixResult {
  distances: number[][];
  durations: number[][];
  sources: Array<{ name: string; location: [number, number] }>;
  destinations: Array<{ name: string; location: [number, number] }>;
}

export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface GeoAddress {
  formatted: string;
  place_id: string | null;
  location: GeoPoint | null;
  components: {
    street?: string;
    number?: string;
    district?: string;
    city?: string;
    state?: string;
    postal_code?: string;
    country?: string;
  };
  precision: string;
  provider: string;
}

export interface GeoRoute {
  polyline: GeoPoint[];
  distance_m: number;
  duration_s: number;
  duration_traffic_s?: number;
  legs: Array<{ distance_m: number; duration_s: number }>;
  provider: string;
  profile: string;
}

export interface GeoMatrix {
  durations_s: (number | null)[][];
  distances_m: (number | null)[][];
  provider: string;
  profile: string;
}

export interface GeoStaticImage {
  image: string;
  width: number;
  height: number;
  provider: string;
}

export interface GeoSnapResult {
  points: GeoPoint[];
  confidence: number | null;
  provider: string;
  distance_m?: number | null;
  duration_s?: number | null;
  polyline?: GeoPoint[];
}

/** Isochrone (delivery zones) */
export interface IsochroneFeature {
  type: 'Feature';
  properties: {
    contour: number;
    color: string;
    opacity: number;
    fill: string;
    'fill-opacity': number;
    fillColor: string;
    fillOpacity: number;
  };
  geometry: {
    type: 'Polygon';
    coordinates: [number, number][][];
  };
}

export interface IsochroneResult {
  type: 'FeatureCollection';
  features: IsochroneFeature[];
}

/** Route Optimization (multi-stop TSP/VRP) */
export interface OptimizationResult {
  trips: Array<{
    distance: number;
    duration: number;
    geometry: { type: string; coordinates: [number, number][] };
    legs: Array<{ distance: number; duration: number }>;
  }>;
  waypoints: Array<{
    name: string;
    location: [number, number];
    waypoint_index: number;
    trips_index: number;
  }>;
  code: string;
}

/** Map Matching (snap GPS traces to roads) */
export interface MapMatchingResult {
  matchings: Array<{
    confidence: number;
    distance: number;
    duration: number;
    geometry: { type: string; coordinates: [number, number][] };
    legs: Array<{ distance: number; duration: number }>;
  }>;
  tracepoints: Array<{
    name: string;
    location: [number, number];
    matchings_index: number;
    waypoint_index: number;
  } | null>;
  code: string;
}

export interface StaticImageResult {
  image: string; // data URL PNG
  width: number;
  height: number;
}

/** Tilequery (query features at location) */
export interface TilequeryFeature {
  type: 'Feature';
  properties: {
    tilequery?: {
      distance: number;
      geometry: string;
      layer: string;
    };
    class?: string;
    type?: string;
    name?: string;
    [key: string]: unknown;
  };
  geometry: {
    type: string;
    coordinates: [number, number] | [number, number][];
  };
}

export interface TilequeryResult {
  type: 'FeatureCollection';
  features: TilequeryFeature[];
}
