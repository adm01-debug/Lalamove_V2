import type { Database, Json } from "../types";

export type pedidos_t = {
  order_geo_events: {
        Row: {
          alert_id: string | null
          distance_m: number | null
          driver_lat: number | null
          driver_lng: number | null
          eta_min: number | null
          event_type: Database["public"]["Enums"]["alert_type"]
          id: string
          job_id: string | null
          notification_status: string
          notified_at: string | null
          order_id: string
          payload: Json
          stop_index: number
          triggered_at: string
        }
        Insert: {
          alert_id?: string | null
          distance_m?: number | null
          driver_lat?: number | null
          driver_lng?: number | null
          eta_min?: number | null
          event_type: Database["public"]["Enums"]["alert_type"]
          id?: string
          job_id?: string | null
          notification_status?: string
          notified_at?: string | null
          order_id: string
          payload?: Json
          stop_index?: number
          triggered_at?: string
        }
        Update: {
          alert_id?: string | null
          distance_m?: number | null
          driver_lat?: number | null
          driver_lng?: number | null
          eta_min?: number | null
          event_type?: Database["public"]["Enums"]["alert_type"]
          id?: string
          job_id?: string | null
          notification_status?: string
          notified_at?: string | null
          order_id?: string
          payload?: Json
          stop_index?: number
          triggered_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "order_geo_events_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_geo_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_geo_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_operator_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_geo_events_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_safe_view"
            referencedColumns: ["id"]
          },
        ]
  },
  active_tracking: {
        Row: {
          alerts_sent: Json | null
          current_latitude: number
          current_longitude: number
          destination_lat: number | null
          destination_lng: number | null
          distance_to_next_stop_m: number | null
          distance_to_route_m: number | null
          driver_id: string
          eta_minutes: number | null
          eta_provider: string | null
          eta_updated_at: string | null
          expected_route: Json | null
          heading: number | null
          id: string
          is_on_route: boolean | null
          is_stopped: boolean | null
          last_updated: string
          near_stop_cycles: number
          next_stop_index: number
          off_route_cycles: number
          order_id: string
          origin_lat: number | null
          origin_lng: number | null
          route_computed_at: string | null
          route_distance_m: number | null
          route_duration_s: number | null
          route_provider: string | null
          speed: number | null
          stopped_since: string | null
          tracking_ended_at: string | null
          tracking_started_at: string | null
          tracking_status: string | null
        }
        Insert: {
          alerts_sent?: Json | null
          current_latitude: number
          current_longitude: number
          destination_lat?: number | null
          destination_lng?: number | null
          distance_to_next_stop_m?: number | null
          distance_to_route_m?: number | null
          driver_id: string
          eta_minutes?: number | null
          eta_provider?: string | null
          eta_updated_at?: string | null
          expected_route?: Json | null
          heading?: number | null
          id?: string
          is_on_route?: boolean | null
          is_stopped?: boolean | null
          last_updated?: string
          near_stop_cycles?: number
          next_stop_index?: number
          off_route_cycles?: number
          order_id: string
          origin_lat?: number | null
          origin_lng?: number | null
          route_computed_at?: string | null
          route_distance_m?: number | null
          route_duration_s?: number | null
          route_provider?: string | null
          speed?: number | null
          stopped_since?: string | null
          tracking_ended_at?: string | null
          tracking_started_at?: string | null
          tracking_status?: string | null
        }
        Update: {
          alerts_sent?: Json | null
          current_latitude?: number
          current_longitude?: number
          destination_lat?: number | null
          destination_lng?: number | null
          distance_to_next_stop_m?: number | null
          distance_to_route_m?: number | null
          driver_id?: string
          eta_minutes?: number | null
          eta_provider?: string | null
          eta_updated_at?: string | null
          expected_route?: Json | null
          heading?: number | null
          id?: string
          is_on_route?: boolean | null
          is_stopped?: boolean | null
          last_updated?: string
          near_stop_cycles?: number
          next_stop_index?: number
          off_route_cycles?: number
          order_id?: string
          origin_lat?: number | null
          origin_lng?: number | null
          route_computed_at?: string | null
          route_distance_m?: number | null
          route_duration_s?: number | null
          route_provider?: string | null
          speed?: number | null
          stopped_since?: string | null
          tracking_ended_at?: string | null
          tracking_started_at?: string | null
          tracking_status?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "active_tracking_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_stats_cache"
            referencedColumns: ["driver_id"]
          },
          {
            foreignKeyName: "active_tracking_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_tracking_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers_safe_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_tracking_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_tracking_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders_operator_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "active_tracking_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: true
            referencedRelation: "orders_safe_view"
            referencedColumns: ["id"]
          },
        ]
    }
};
