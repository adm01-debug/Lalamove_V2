import type { Json } from "../types";

export type lalamove_api_t = {
  lalamove_rate_limits: {
        Row: {
          attempts: number
          created_at: string
          endpoint: string
          id: string
          limit_remaining: number | null
          limit_reset_at: string | null
          limit_total: number | null
          method: string
          raw_headers: Json
          request_id: string | null
          status: number
          usage_ratio: number | null
        }
        Insert: {
          attempts?: number
          created_at?: string
          endpoint: string
          id?: string
          limit_remaining?: number | null
          limit_reset_at?: string | null
          limit_total?: number | null
          method: string
          raw_headers?: Json
          request_id?: string | null
          status: number
          usage_ratio?: number | null
        }
        Update: {
          attempts?: number
          created_at?: string
          endpoint?: string
          id?: string
          limit_remaining?: number | null
          limit_reset_at?: string | null
          limit_total?: number | null
          method?: string
          raw_headers?: Json
          request_id?: string | null
          status?: number
          usage_ratio?: number | null
        }
        Relationships: []
  },
  lalamove_uapi_sessions: {
        Row: {
          cursor_import: Json
          access_token: string
          city_id: number | null
          created_at: string | null
          ep_role: number | null
          id: string
          is_active: boolean | null
          last_refreshed_at: string | null
          refresh_method: string | null
          refresh_token: string
          token_expires_at: string
          token_obtained_at: string
          updated_at: string | null
          user_fid: string | null
        }
        Insert: {
          cursor_import?: Json | null
          access_token: string
          city_id?: number | null
          created_at?: string | null
          ep_role?: number | null
          id?: string
          is_active?: boolean | null
          last_refreshed_at?: string | null
          refresh_method?: string | null
          refresh_token: string
          token_expires_at?: string
          token_obtained_at?: string
          updated_at?: string | null
          user_fid?: string | null
        }
        Update: {
          cursor_import?: Json | null
          access_token?: string
          city_id?: number | null
          created_at?: string | null
          ep_role?: number | null
          id?: string
          is_active?: boolean | null
          last_refreshed_at?: string | null
          refresh_method?: string | null
          refresh_token?: string
          token_expires_at?: string
          token_obtained_at?: string
          updated_at?: string | null
          user_fid?: string | null
        }
        Relationships: []
  },
  lalamove_uapi_write_queue: {
        Row: {
          action: string
          attempts: number
          created_at: string
          error: string | null
          id: number
          processed_at: string | null
          requested_by: string | null
          result: Json | null
          status: string
          uapi_args: Json
          uapi_method: string
        }
        Insert: {
          action: string
          attempts?: number
          created_at?: string
          error?: string | null
          id?: number
          processed_at?: string | null
          requested_by?: string | null
          result?: Json | null
          status?: string
          uapi_args?: Json
          uapi_method: string
        }
        Update: {
          action?: string
          attempts?: number
          created_at?: string
          error?: string | null
          id?: number
          processed_at?: string | null
          requested_by?: string | null
          result?: Json | null
          status?: string
          uapi_args?: Json
          uapi_method?: string
        }
        Relationships: []
  },
  lalamove_webhook_config: {
        Row: {
          created_at: string
          environment: string
          id: string
          is_active: boolean
          notes: string | null
          registered_at: string
          registered_by: string | null
          updated_at: string
          url: string
        }
        Insert: {
          created_at?: string
          environment?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          registered_at?: string
          registered_by?: string | null
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          environment?: string
          id?: string
          is_active?: boolean
          notes?: string | null
          registered_at?: string
          registered_by?: string | null
          updated_at?: string
          url?: string
        }
        Relationships: []
    }
};
