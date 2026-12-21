import type { Json } from "../types";

export type sistema_t = {
  cache_refresh_log: {
        Row: {
          error_message: string | null
          id: string
          refresh_completed_at: string | null
          refresh_duration_ms: number | null
          refresh_started_at: string
          row_count: number | null
          status: string
          triggered_by: string
          view_name: string
        }
        Insert: {
          error_message?: string | null
          id?: string
          refresh_completed_at?: string | null
          refresh_duration_ms?: number | null
          refresh_started_at?: string
          row_count?: number | null
          status?: string
          triggered_by?: string
          view_name: string
        }
        Update: {
          error_message?: string | null
          id?: string
          refresh_completed_at?: string | null
          refresh_duration_ms?: number | null
          refresh_started_at?: string
          row_count?: number | null
          status?: string
          triggered_by?: string
          view_name?: string
        }
        Relationships: []
  },
  cron_job_logs: {
        Row: {
          completed_at: string | null
          created_at: string
          duration_ms: number | null
          error_message: string | null
          executed_at: string
          id: string
          job_name: string
          result: Json | null
          success: boolean | null
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          executed_at?: string
          id?: string
          job_name: string
          result?: Json | null
          success?: boolean | null
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          duration_ms?: number | null
          error_message?: string | null
          executed_at?: string
          id?: string
          job_name?: string
          result?: Json | null
          success?: boolean | null
        }
        Relationships: []
  },
  feature_flags: {
        Row: {
          created_at: string
          description: string | null
          id: string
          is_enabled: boolean
          name: string
          rules: Json | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          description?: string | null
          id?: string
          is_enabled?: boolean
          name: string
          rules?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          description?: string | null
          id?: string
          is_enabled?: boolean
          name?: string
          rules?: Json | null
          updated_at?: string
        }
        Relationships: []
  },
  job_queue: {
        Row: {
          attempts: number
          completed_at: string | null
          created_at: string
          created_by: string | null
          dedup_key: string | null
          error_message: string | null
          error_stack: string | null
          id: string
          max_attempts: number
          metadata: Json
          next_retry_at: string | null
          payload: Json
          priority: number
          started_at: string | null
          status: string
          type: string
          updated_at: string
        }
        Insert: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          dedup_key?: string | null
          error_message?: string | null
          error_stack?: string | null
          id?: string
          max_attempts?: number
          metadata?: Json
          next_retry_at?: string | null
          payload: Json
          priority?: number
          started_at?: string | null
          status?: string
          type: string
          updated_at?: string
        }
        Update: {
          attempts?: number
          completed_at?: string | null
          created_at?: string
          created_by?: string | null
          dedup_key?: string | null
          error_message?: string | null
          error_stack?: string | null
          id?: string
          max_attempts?: number
          metadata?: Json
          next_retry_at?: string | null
          payload?: Json
          priority?: number
          started_at?: string | null
          status?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
  },
  job_queue_processing_log: {
        Row: {
          duration_ms: number | null
          failed: number
          id: string
          metadata: Json
          processed: number
          run_at: string
          skipped: number
          succeeded: number
        }
        Insert: {
          duration_ms?: number | null
          failed: number
          id?: string
          metadata?: Json
          processed: number
          run_at?: string
          skipped: number
          succeeded: number
        }
        Update: {
          duration_ms?: number | null
          failed?: number
          id?: string
          metadata?: Json
          processed?: number
          run_at?: string
          skipped?: number
          succeeded?: number
        }
        Relationships: []
  },
  mcp_diagnostics_grants: {
        Row: {
          created_at: string
          granted_by: string | null
          id: string
          is_active: boolean
          purpose: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          granted_by?: string | null
          id?: string
          is_active?: boolean
          purpose: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          granted_by?: string | null
          id?: string
          is_active?: boolean
          purpose?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
  },
  query_telemetry: {
        Row: {
          count_mode: string | null
          created_at: string
          duration_ms: number
          error_message: string | null
          id: string
          operation: string
          query_limit: number | null
          query_offset: number | null
          record_count: number | null
          rpc_name: string | null
          severity: string
          table_name: string | null
          user_id: string | null
        }
        Insert: {
          count_mode?: string | null
          created_at?: string
          duration_ms?: number
          error_message?: string | null
          id?: string
          operation?: string
          query_limit?: number | null
          query_offset?: number | null
          record_count?: number | null
          rpc_name?: string | null
          severity?: string
          table_name?: string | null
          user_id?: string | null
        }
        Update: {
          count_mode?: string | null
          created_at?: string
          duration_ms?: number
          error_message?: string | null
          id?: string
          operation?: string
          query_limit?: number | null
          query_offset?: number | null
          record_count?: number | null
          rpc_name?: string | null
          severity?: string
          table_name?: string | null
          user_id?: string | null
        }
        Relationships: []
  },
  rate_limit_logs: {
        Row: {
          blocked: boolean | null
          country_code: string | null
          created_at: string | null
          endpoint: string
          id: string
          ip_address: unknown
          request_count: number | null
          user_agent: string | null
          user_id: string | null
          window_end: string | null
          window_start: string | null
        }
        Insert: {
          blocked?: boolean | null
          country_code?: string | null
          created_at?: string | null
          endpoint: string
          id?: string
          ip_address: unknown
          request_count?: number | null
          user_agent?: string | null
          user_id?: string | null
          window_end?: string | null
          window_start?: string | null
        }
        Update: {
          blocked?: boolean | null
          country_code?: string | null
          created_at?: string | null
          endpoint?: string
          id?: string
          ip_address?: unknown
          request_count?: number | null
          user_agent?: string | null
          user_id?: string | null
          window_end?: string | null
          window_start?: string | null
        }
        Relationships: []
  },
  runtime_error_logs: {
        Row: {
          app_version: string | null
          component_stack: string | null
          created_at: string
          error_id: string
          error_message: string
          error_name: string
          fingerprint: string | null
          first_seen_at: string
          id: string
          last_seen_at: string
          metadata: Json | null
          occurrence_count: number
          resolved: boolean
          resolved_at: string | null
          resolved_by: string | null
          severity: string
          source: string
          stack_trace: string | null
          url: string | null
          user_agent: string | null
          user_id: string | null
        }
        Insert: {
          app_version?: string | null
          component_stack?: string | null
          created_at?: string
          error_id: string
          error_message: string
          error_name: string
          fingerprint?: string | null
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          metadata?: Json | null
          occurrence_count?: number
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source?: string
          stack_trace?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Update: {
          app_version?: string | null
          component_stack?: string | null
          created_at?: string
          error_id?: string
          error_message?: string
          error_name?: string
          fingerprint?: string | null
          first_seen_at?: string
          id?: string
          last_seen_at?: string
          metadata?: Json | null
          occurrence_count?: number
          resolved?: boolean
          resolved_at?: string | null
          resolved_by?: string | null
          severity?: string
          source?: string
          stack_trace?: string | null
          url?: string | null
          user_agent?: string | null
          user_id?: string | null
        }
        Relationships: []
  },
  security_test_logs: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          operation: string
          role_tested: string
          success: boolean
          table_name: string
          test_name: string
        }
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          operation: string
          role_tested: string
          success: boolean
          table_name: string
          test_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          operation?: string
          role_tested?: string
          success?: boolean
          table_name?: string
          test_name?: string
        }
        Relationships: []
  },
  report_presets: {
        Row: {
          created_at: string
          filters: Json
          id: string
          name: string
          updated_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          filters?: Json
          id?: string
          name: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          filters?: Json
          id?: string
          name?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
    },
  web_vitals: {
        Row: {
          connection: string | null
          created_at: string
          delta: number | null
          id: number
          metric: string
          metric_id: string | null
          navigation_type: string | null
          page: string
          rating: string
          value: number
        }
        Insert: {
          connection?: string | null
          created_at?: string
          delta?: number | null
          id?: number
          metric: string
          metric_id?: string | null
          navigation_type?: string | null
          page: string
          rating: string
          value: number
        }
        Update: {
          connection?: string | null
          created_at?: string
          delta?: number | null
          id?: number
          metric?: string
          metric_id?: string | null
          navigation_type?: string | null
          page?: string
          rating?: string
          value?: number
        }
        Relationships: []
    }
  edge_secrets: {
        Row: {
          name: string
          value: string
          description: string | null
          updated_at: string
        }
        Insert: {
          name: string
          value?: string
          description?: string | null
          updated_at?: string
        }
        Update: {
          name?: string
          value?: string
          description?: string | null
          updated_at?: string
        }
        Relationships: []
  },
  evento_destinos: {
        Row: {
          ativo: boolean
          criado_em: string
          max_tentativas: number
          nome: string
          nome_chave: string
          segredo_env: string
          tipos: string[]
          url: string
        }
        Insert: {
          ativo?: boolean
          criado_em?: string
          max_tentativas?: number
          nome: string
          nome_chave?: string
          segredo_env: string
          tipos?: string[]
          url: string
        }
        Update: {
          ativo?: boolean
          criado_em?: string
          max_tentativas?: number
          nome?: string
          nome_chave?: string
          segredo_env?: string
          tipos?: string[]
          url?: string
        }
        Relationships: []
  },
  evento_inbox: {
        Row: {
          dados: Json
          evento_id: string
          ids: Json
          ocorrido_em: string | null
          origem: string | null
          processado_em: string | null
          recebido_em: string
          tipo: string
        }
        Insert: {
          dados?: Json
          evento_id: string
          ids?: Json
          ocorrido_em?: string | null
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          tipo: string
        }
        Update: {
          dados?: Json
          evento_id?: string
          ids?: Json
          ocorrido_em?: string | null
          origem?: string | null
          processado_em?: string | null
          recebido_em?: string
          tipo?: string
        }
        Relationships: []
  },
  evento_publicacao_falha: {
        Row: {
          chave_negocio: string | null
          criado_em: string
          dados: Json | null
          evento_id: string | null
          id: number
          ids: Json | null
          motivo: string
          origem: string | null
          republicado_em: string | null
          tipo: string
          versao: number | null
        }
        Insert: {
          chave_negocio?: string | null
          criado_em?: string
          dados?: Json | null
          evento_id?: string | null
          id?: number
          ids?: Json | null
          motivo: string
          origem?: string | null
          republicado_em?: string | null
          tipo: string
          versao?: number | null
        }
        Update: {
          chave_negocio?: string | null
          criado_em?: string
          dados?: Json | null
          evento_id?: string | null
          id?: number
          ids?: Json | null
          motivo?: string
          origem?: string | null
          republicado_em?: string | null
          tipo?: string
          versao?: number | null
        }
        Relationships: []
  },
  outbox: {
        Row: {
          chave_unica: string
          dados: Json
          evento_id: string
          ids: Json
          ocorrido_em: string
          origem: string
          tipo: string
          versao: number
        }
        Insert: {
          chave_unica: string
          dados?: Json
          evento_id?: string
          ids?: Json
          ocorrido_em?: string
          origem: string
          tipo: string
          versao?: number
        }
        Update: {
          chave_unica?: string
          dados?: Json
          evento_id?: string
          ids?: Json
          ocorrido_em?: string
          origem?: string
          tipo?: string
          versao?: number
        }
        Relationships: []
  },
  outbox_entregas: {
        Row: {
          destino: string
          entregue_em: string | null
          evento_id: string
          proxima_tentativa_em: string
          reservado_em: string | null
          status: string
          tentativas: number
          ultimo_erro: string | null
        }
        Insert: {
          destino: string
          entregue_em?: string | null
          evento_id: string
          proxima_tentativa_em?: string
          reservado_em?: string | null
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Update: {
          destino?: string
          entregue_em?: string | null
          evento_id?: string
          proxima_tentativa_em?: string
          reservado_em?: string | null
          status?: string
          tentativas?: number
          ultimo_erro?: string | null
        }
        Relationships: []
  },

};
