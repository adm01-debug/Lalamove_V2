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
          access_token: string
          city_id: number | null
          created_at: string | null
          cursor_import: Json
          device_id: string | null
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
          access_token: string
          city_id?: number | null
          created_at?: string | null
          cursor_import?: Json | null
          device_id?: string | null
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
          access_token?: string
          city_id?: number | null
          created_at?: string | null
          cursor_import?: Json | null
          device_id?: string | null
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
  lalamove_quotations: {
        Row: {
          id: string
          quotation_id: string
          service_type: string
          status: string
          total_fee: number | null
          currency: string
          expires_at: string
          stops: Json
          price_breakdown: Json | null
          distance: Json | null
          request_payload: Json | null
          order_id: string | null
          consumed_at: string | null
          created_by: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          quotation_id: string
          service_type: string
          status?: string
          total_fee?: number | null
          currency?: string
          expires_at: string
          stops?: Json
          price_breakdown?: Json | null
          distance?: Json | null
          request_payload?: Json | null
          order_id?: string | null
          consumed_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: {
          id?: string
          quotation_id?: string
          service_type?: string
          status?: string
          total_fee?: number | null
          currency?: string
          expires_at?: string
          stops?: Json
          price_breakdown?: Json | null
          distance?: Json | null
          request_payload?: Json | null
          order_id?: string | null
          consumed_at?: string | null
          created_by?: string | null
          created_at?: string
          updated_at?: string
        }
        Relationships: []
  },
  lalamove_uapi_snapshot: {
        Row: {
          resource: string
          payload: Json
          city_id: number | null
          collected_at: string
          expires_at: string
          collected_by: string
          updated_at: string
        }
        Insert: {
          resource: string
          payload: Json
          city_id?: number | null
          collected_at?: string
          expires_at?: string
          collected_by?: string
          updated_at?: string
        }
        Update: {
          resource?: string
          payload?: Json
          city_id?: number | null
          collected_at?: string
          expires_at?: string
          collected_by?: string
          updated_at?: string
        }
        Relationships: []
  },
  lalamove_uapi_statement_item: {
        Row: {
          item_key: string
          city_id: number | null
          occurred_at_local: string
          payload: Json
          first_seen_at: string
          last_seen_at: string
        }
        Insert: {
          item_key: string
          city_id?: number | null
          occurred_at_local: string
          payload: Json
          first_seen_at?: string
          last_seen_at?: string
        }
        Update: {
          item_key?: string
          city_id?: number | null
          occurred_at_local?: string
          payload?: Json
          first_seen_at?: string
          last_seen_at?: string
        }
        Relationships: []
  },
  promo_corrida_do_loggi: {
        Row: {
          atualizada_em: string
          champions_pedido_id: string | null
          criada_em: string
          criada_por: string
          lalamove_order_id: string | null
          loggi_coleta_id: string | null
          loggi_corrida_id: string
          loggi_entrega_id: string | null
          pedida_em: string
          pedida_pelo_evento: string | null
          tipo: string | null
          ultimo_erro: string | null
          valor_maximo: number | null
        }
        Insert: {
          atualizada_em?: string
          champions_pedido_id?: string | null
          criada_em?: string
          criada_por?: string
          lalamove_order_id?: string | null
          loggi_coleta_id?: string | null
          loggi_corrida_id?: string
          loggi_entrega_id?: string | null
          pedida_em?: string
          pedida_pelo_evento?: string | null
          tipo?: string | null
          ultimo_erro?: string | null
          valor_maximo?: number | null
        }
        Update: {
          atualizada_em?: string
          champions_pedido_id?: string | null
          criada_em?: string
          criada_por?: string
          lalamove_order_id?: string | null
          loggi_coleta_id?: string | null
          loggi_corrida_id?: string
          loggi_entrega_id?: string | null
          pedida_em?: string
          pedida_pelo_evento?: string | null
          tipo?: string | null
          ultimo_erro?: string | null
          valor_maximo?: number | null
        }
        Relationships: []
  },
};
