import type { Json } from "../types";

export type geo_t = {
  geo_blocks: {
        Row: {
          block_type: string
          blocked_by: string | null
          country_code: string
          country_name: string
          created_at: string
          expires_at: string | null
          id: string
          is_blocked: boolean
          reason: string | null
          updated_at: string
        }
        Insert: {
          block_type?: string
          blocked_by?: string | null
          country_code: string
          country_name: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_blocked?: boolean
          reason?: string | null
          updated_at?: string
        }
        Update: {
          block_type?: string
          blocked_by?: string | null
          country_code?: string
          country_name?: string
          created_at?: string
          expires_at?: string | null
          id?: string
          is_blocked?: boolean
          reason?: string | null
          updated_at?: string
        }
        Relationships: []
  },
  geo_budget: {
        Row: {
          alert_at_pct: number
          blocked_warned_month: string | null
          hard_stop: boolean
          monthly_limit_usd: number
          provider: string
          updated_at: string
          updated_by: string | null
          warned_month: string | null
        }
        Insert: {
          alert_at_pct?: number
          blocked_warned_month?: string | null
          hard_stop?: boolean
          monthly_limit_usd?: number
          provider: string
          updated_at?: string
          updated_by?: string | null
          warned_month?: string | null
        }
        Update: {
          alert_at_pct?: number
          blocked_warned_month?: string | null
          hard_stop?: boolean
          monthly_limit_usd?: number
          provider?: string
          updated_at?: string
          updated_by?: string | null
          warned_month?: string | null
        }
        Relationships: []
  },
  geo_cache: {
        Row: {
          created_at: string
          expires_at: string
          function: string
          key: string
          provider: string
          response: Json
        }
        Insert: {
          created_at?: string
          expires_at: string
          function: string
          key: string
          provider: string
          response: Json
        }
        Update: {
          created_at?: string
          expires_at?: string
          function?: string
          key?: string
          provider?: string
          response?: Json
        }
        Relationships: []
  },
  geo_defaults: {
        Row: {
          approach_eta_min: number
          approach_radius_m: number
          arrived_radius_m: number
          id: boolean
          late_tolerance_min: number
          notify_delivery_contact: boolean
          off_route_threshold_m: number
          quiet_hours_end: string
          quiet_hours_start: string
          quiet_hours_tz: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          approach_eta_min?: number
          approach_radius_m?: number
          arrived_radius_m?: number
          id?: boolean
          late_tolerance_min?: number
          notify_delivery_contact?: boolean
          off_route_threshold_m?: number
          quiet_hours_end?: string
          quiet_hours_start?: string
          quiet_hours_tz?: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approach_eta_min?: number
          approach_radius_m?: number
          arrived_radius_m?: number
          id?: boolean
          late_tolerance_min?: number
          notify_delivery_contact?: boolean
          off_route_threshold_m?: number
          quiet_hours_end?: string
          quiet_hours_start?: string
          quiet_hours_tz?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
  },
  geo_price_list: {
        Row: {
          free_quota_month: number
          note: string | null
          provider: string
          sku: string
          unit_cost_per_1000: number
          updated_at: string
        }
        Insert: {
          free_quota_month?: number
          note?: string | null
          provider: string
          sku: string
          unit_cost_per_1000: number
          updated_at?: string
        }
        Update: {
          free_quota_month?: number
          note?: string | null
          provider?: string
          sku?: string
          unit_cost_per_1000?: number
          updated_at?: string
        }
        Relationships: []
  },
  geo_settings: {
        Row: {
          config: Json
          fallback_provider: string | null
          function: string
          provider: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          config?: Json
          fallback_provider?: string | null
          function: string
          provider: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          config?: Json
          fallback_provider?: string | null
          function?: string
          provider?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
  },
  geo_usage: {
        Row: {
          count: number
          day: string
          est_cost_usd: number
          function: string
          provider: string
          sku: string
          updated_at: string
        }
        Insert: {
          count?: number
          day: string
          est_cost_usd?: number
          function: string
          provider: string
          sku: string
          updated_at?: string
        }
        Update: {
          count?: number
          day?: string
          est_cost_usd?: number
          function?: string
          provider?: string
          sku?: string
          updated_at?: string
        }
        Relationships: []
  },
  map_settings_overrides: {
        Row: {
          context_key: string
          created_at: string | null
          geofence_radius: number | null
          id: string
          off_route_threshold: number | null
          stopped_threshold: number | null
          updated_at: string | null
          user_id: string | null
        }
        Insert: {
          context_key: string
          created_at?: string | null
          geofence_radius?: number | null
          id?: string
          off_route_threshold?: number | null
          stopped_threshold?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Update: {
          context_key?: string
          created_at?: string | null
          geofence_radius?: number | null
          id?: string
          off_route_threshold?: number | null
          stopped_threshold?: number | null
          updated_at?: string | null
          user_id?: string | null
        }
        Relationships: []
  },
  region_cache: {
        Row: {
          coord_key: string
          created_at: string
          region: string
          updated_at: string
        }
        Insert: {
          coord_key: string
          created_at?: string
          region: string
          updated_at?: string
        }
        Update: {
          coord_key?: string
          created_at?: string
          region?: string
          updated_at?: string
        }
        Relationships: []
    }
};
