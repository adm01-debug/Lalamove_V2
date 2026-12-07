import type { Order } from '@/types';

export type { Order };

export interface OrderDetailModalProps {
  order: Order | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface StopProof {
  id: string;
  stop_id: string;
  pod_status?: string | null;
  pod_image_url?: string | null;
  pod_delivered_at?: string | null;
  pop_status?: string | null;
  pop_image_url?: string | null;
  pop_picked_up_at?: string | null;
  delivery_code?: string | null;
  delivery_code_status?: string | null;
}

export interface Stop {
  id: string;
  order_id: string;
  stop_index: number;
  address?: string;
  pod_image_url?: string | null;
  pod_delivered_at?: string | null;
  pod_status?: string | null;
  lalamove_stop_proofs?: StopProof[] | null;
}

export interface MapCoordinate {
  lat: number | null;
  lng: number | null;
}

export interface TrackingMapData {
  pickup: MapCoordinate | null;
  delivery: MapCoordinate | null;
  driver: MapCoordinate | null;
  expectedRoute: unknown;
  isTrackingActive: boolean;
}
