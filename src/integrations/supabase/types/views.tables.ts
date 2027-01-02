import type { Database, Json } from "../types";

export type views_t = {
  cache_status: {
        Row: {
          is_stale: boolean | null
          last_refresh: string | null
          refresh_duration_ms: number | null
          row_count: number | null
          status: string | null
          view_name: string | null
        }
        Relationships: []
  },
  delivery_metrics_cache: {
        Row: {
          avg_delay_minutes: number | null
          avg_value: number | null
          cached_at: string | null
          cancelled_orders: number | null
          completed_orders: number | null
          delivery_date: string | null
          failed_orders: number | null
          in_progress_orders: number | null
          max_value: number | null
          total_orders: number | null
          total_value: number | null
        }
        Relationships: []
  },
  drivers_safe_view: {
        Row: {
          avg_delay_minutes: number | null
          blacklist_reason: string | null
          blacklisted: boolean | null
          cancelled_deliveries: number | null
          completed_deliveries: number | null
          created_at: string | null
          external_rating: number | null
          external_success_rate: number | null
          external_total_deliveries: number | null
          failed_deliveries: number | null
          failure_rate: number | null
          first_seen_at: string | null
          id: string | null
          lalamove_id: string | null
          last_active_at: string | null
          last_delivery_at: string | null
          last_evaluated_at: string | null
          name: string | null
          notes: string | null
          phone: string | null
          photo_url: string | null
          rating: number | null
          risk_level: string | null
          risk_reasons: Json | null
          risk_score: number | null
          status: Database["public"]["Enums"]["driver_status"] | null
          success_rate: number | null
          total_deliveries: number | null
          updated_at: string | null
          vehicle_plate: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"] | null
          whitelisted: boolean | null
        }
        Insert: {
          avg_delay_minutes?: number | null
          blacklist_reason?: string | null
          blacklisted?: boolean | null
          cancelled_deliveries?: number | null
          completed_deliveries?: number | null
          created_at?: string | null
          external_rating?: number | null
          external_success_rate?: number | null
          external_total_deliveries?: number | null
          failed_deliveries?: number | null
          failure_rate?: number | null
          first_seen_at?: string | null
          id?: string | null
          lalamove_id?: string | null
          last_active_at?: string | null
          last_delivery_at?: string | null
          last_evaluated_at?: string | null
          name?: string | null
          notes?: string | null
          phone?: never
          photo_url?: string | null
          rating?: number | null
          risk_level?: string | null
          risk_reasons?: Json | null
          risk_score?: number | null
          status?: Database["public"]["Enums"]["driver_status"] | null
          success_rate?: number | null
          total_deliveries?: number | null
          updated_at?: string | null
          vehicle_plate?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"] | null
          whitelisted?: boolean | null
        }
        Update: {
          avg_delay_minutes?: number | null
          blacklist_reason?: string | null
          blacklisted?: boolean | null
          cancelled_deliveries?: number | null
          completed_deliveries?: number | null
          created_at?: string | null
          external_rating?: number | null
          external_success_rate?: number | null
          external_total_deliveries?: number | null
          failed_deliveries?: number | null
          failure_rate?: number | null
          first_seen_at?: string | null
          id?: string | null
          lalamove_id?: string | null
          last_active_at?: string | null
          last_delivery_at?: string | null
          last_evaluated_at?: string | null
          name?: string | null
          notes?: string | null
          phone?: never
          photo_url?: string | null
          rating?: number | null
          risk_level?: string | null
          risk_reasons?: Json | null
          risk_score?: number | null
          status?: Database["public"]["Enums"]["driver_status"] | null
          success_rate?: number | null
          total_deliveries?: number | null
          updated_at?: string | null
          vehicle_plate?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"] | null
          whitelisted?: boolean | null
        }
        Relationships: []
  },
  geo_usage_month: {
        Row: {
          count: number | null
          est_cost_usd: number | null
          function: string | null
          provider: string | null
          sku: string | null
        }
        Relationships: []
  },
  hourly_metrics_cache: {
        Row: {
          avg_value: number | null
          cached_at: string | null
          completed_orders: number | null
          hour: string | null
          total_orders: number | null
          total_value: number | null
        }
        Relationships: []
  },
  alerts_sent_operator_view: {
        Row: {
          alert_id: string
          channel: string
          created_at: string
          delivered_at: string | null
          error_message: string | null
          id: string
          metadata: Json | null
          recipient: string
          retry_count: number | null
          sent_at: string | null
          status: string
        }
        Relationships: []
  },
  alert_configurations_operator_view: {
        Row: {
          alert_type: Database["public"]["Enums"]["alert_type"]
          channel: string
          conditions: Json | null
          config: Json | null
          created_at: string
          created_by: string | null
          dedup_window_seconds: number
          email_addresses: string[] | null
          escalation_after_seconds: number
          escalation_email_addresses: string[] | null
          escalation_enabled: boolean
          escalation_slack_channels: string[] | null
          escalation_whatsapp_numbers: string[] | null
          fallback_channel: string | null
          fallback_recipients: string[] | null
          id: string
          is_enabled: boolean | null
          message_template: string | null
          min_interval_seconds: number | null
          n8n_webhook_url: string | null
          name: string | null
          notify_email: boolean | null
          notify_n8n_webhook: boolean | null
          notify_slack: boolean | null
          notify_sms: boolean | null
          notify_whatsapp: boolean | null
          notify_zapp_group: boolean
          notify_zapp_message: boolean
          recipients: string[] | null
          slack_channels: string[] | null
          sms_numbers: string[] | null
          updated_at: string
          whatsapp_numbers: string[] | null
          zapp_group_jids: string[]
          zapp_recipients: string[] | null
        }
        Relationships: []
  },
  lalamove_stops_operator_view: {
        Row: {
          address: string | null
          address_components: Json | null
          arrived_at: string | null
          completed_at: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string | null
          geocode_match_confidence: string | null
          geocode_precision: string | null
          id: string | null
          latitude: number | null
          longitude: number | null
          order_id: string | null
          place_id: string | null
          pod_delivered_at: string | null
          pod_image_url: string | null
          pod_status: string | null
          remarks: string | null
          stop_id: string | null
          stop_index: number | null
        }
        Relationships: []
  },
  notification_messages_operator_view: {
        Row: {
          alert_id: string | null
          attempt: number | null
          body_preview: string | null
          channel: string | null
          client_message_id: string | null
          cost_cents: number | null
          created_at: string | null
          delivered_at: string | null
          direction: string | null
          driver_id: string | null
          error_code: string | null
          event: string | null
          expires_at: string | null
          failed_at: string | null
          fallback_of: string | null
          id: string | null
          metadata: Json | null
          occurred_at: string | null
          order_id: string | null
          provider: string | null
          provider_message_id: string | null
          provider_sequence: number | null
          read_at: string | null
          recipient_phone: string | null
          role: string | null
          segments: number | null
          sent_at: string | null
          status: string | null
          stop_id: string | null
          template_key: string | null
          template_version: number | null
          updated_at: string | null
        }
        Relationships: []
  },
  orders_operator_view: {
        Row: {
          actual_delivery: string | null
          cost_center: string | null
          created_at: string | null
          currency: string | null
          custom_rating: number | null
          customer_name: string | null
          customer_phone: string | null
          delay_minutes: number | null
          delivery_address: string | null
          delivery_latitude: number | null
          delivery_longitude: number | null
          department: string | null
          distance_meters: number | null
          driver_id: string | null
          driver_phone: string | null
          duration_minutes: number | null
          estimated_delivery: string | null
          id: string | null
          internal_notes: string | null
          internal_order_id: string | null
          internal_status: string | null
          is_urgent: boolean | null
          lalamove_id: string | null
          metadata: Json | null
          outcome: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address: string | null
          pickup_contact_phone: string | null
          pickup_latitude: number | null
          pickup_longitude: number | null
          quotation_id: string | null
          scheduled_at: string | null
          share_link: string | null
          status: Database["public"]["Enums"]["order_status"] | null
          tags: string[] | null
          total_cost: number | null
          updated_at: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"] | null
        }
        Insert: {
          actual_delivery?: string | null
          cost_center?: string | null
          created_at?: string | null
          currency?: string | null
          custom_rating?: number | null
          customer_name?: string | null
          customer_phone?: never
          delay_minutes?: number | null
          delivery_address?: string | null
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          department?: string | null
          distance_meters?: number | null
          driver_id?: string | null
          driver_phone?: never
          duration_minutes?: number | null
          estimated_delivery?: string | null
          id?: string | null
          internal_notes?: string | null
          internal_order_id?: string | null
          internal_status?: string | null
          is_urgent?: boolean | null
          lalamove_id?: string | null
          metadata?: Json | null
          outcome?: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address?: string | null
          pickup_contact_phone?: never
          pickup_latitude?: number | null
          pickup_longitude?: number | null
          quotation_id?: string | null
          scheduled_at?: string | null
          share_link?: string | null
          status?: Database["public"]["Enums"]["order_status"] | null
          tags?: string[] | null
          total_cost?: number | null
          updated_at?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"] | null
        }
        Update: {
          actual_delivery?: string | null
          cost_center?: string | null
          created_at?: string | null
          currency?: string | null
          custom_rating?: number | null
          customer_name?: string | null
          customer_phone?: never
          delay_minutes?: number | null
          delivery_address?: string | null
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          department?: string | null
          distance_meters?: number | null
          driver_id?: string | null
          driver_phone?: never
          duration_minutes?: number | null
          estimated_delivery?: string | null
          id?: string | null
          internal_notes?: string | null
          internal_order_id?: string | null
          internal_status?: string | null
          is_urgent?: boolean | null
          lalamove_id?: string | null
          metadata?: Json | null
          outcome?: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address?: string | null
          pickup_contact_phone?: never
          pickup_latitude?: number | null
          pickup_longitude?: number | null
          quotation_id?: string | null
          scheduled_at?: string | null
          share_link?: string | null
          status?: Database["public"]["Enums"]["order_status"] | null
          tags?: string[] | null
          total_cost?: number | null
          updated_at?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "lalamove_orders_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_orders_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers_safe_view"
            referencedColumns: ["id"]
          },
        ]
  },
  orders_safe_view: {
        Row: {
          actual_delivery: string | null
          cost_center: string | null
          created_at: string | null
          currency: string | null
          custom_rating: number | null
          customer_name: string | null
          customer_phone: string | null
          delay_minutes: number | null
          delivery_address: string | null
          delivery_latitude: number | null
          delivery_longitude: number | null
          department: string | null
          distance_meters: number | null
          driver_id: string | null
          duration_minutes: number | null
          estimated_delivery: string | null
          id: string | null
          internal_notes: string | null
          internal_order_id: string | null
          internal_status: string | null
          is_urgent: boolean | null
          lalamove_id: string | null
          metadata: Json | null
          outcome: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address: string | null
          pickup_latitude: number | null
          pickup_longitude: number | null
          quotation_id: string | null
          scheduled_at: string | null
          share_link: string | null
          status: Database["public"]["Enums"]["order_status"] | null
          tags: string[] | null
          total_cost: number | null
          updated_at: string | null
          vehicle_type: Database["public"]["Enums"]["vehicle_type"] | null
        }
        Insert: {
          actual_delivery?: string | null
          cost_center?: string | null
          created_at?: string | null
          currency?: string | null
          custom_rating?: number | null
          customer_name?: string | null
          customer_phone?: never
          delay_minutes?: number | null
          delivery_address?: string | null
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          department?: string | null
          distance_meters?: number | null
          driver_id?: string | null
          duration_minutes?: number | null
          estimated_delivery?: string | null
          id?: string | null
          internal_notes?: string | null
          internal_order_id?: string | null
          internal_status?: string | null
          is_urgent?: boolean | null
          lalamove_id?: string | null
          metadata?: Json | null
          outcome?: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address?: string | null
          pickup_latitude?: number | null
          pickup_longitude?: number | null
          quotation_id?: string | null
          scheduled_at?: string | null
          share_link?: string | null
          status?: Database["public"]["Enums"]["order_status"] | null
          tags?: string[] | null
          total_cost?: number | null
          updated_at?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"] | null
        }
        Update: {
          actual_delivery?: string | null
          cost_center?: string | null
          created_at?: string | null
          currency?: string | null
          custom_rating?: number | null
          customer_name?: string | null
          customer_phone?: never
          delay_minutes?: number | null
          delivery_address?: string | null
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          department?: string | null
          distance_meters?: number | null
          driver_id?: string | null
          duration_minutes?: number | null
          estimated_delivery?: string | null
          id?: string | null
          internal_notes?: string | null
          internal_order_id?: string | null
          internal_status?: string | null
          is_urgent?: boolean | null
          lalamove_id?: string | null
          metadata?: Json | null
          outcome?: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address?: string | null
          pickup_latitude?: number | null
          pickup_longitude?: number | null
          quotation_id?: string | null
          scheduled_at?: string | null
          share_link?: string | null
          status?: Database["public"]["Enums"]["order_status"] | null
          tags?: string[] | null
          total_cost?: number | null
          updated_at?: string | null
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"] | null
        }
        Relationships: [
          {
            foreignKeyName: "lalamove_orders_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_orders_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "drivers_safe_view"
            referencedColumns: ["id"]
          },
        ]
    }
  vw_cadastros_externos: {
        Row: {
          id: string | null
          name: string | null
          trading_name: string | null
          razao_social: string | null
          cnpj: string | null
          website: string | null
          ramo_atividade: string | null
          status: string | null
          papeis: string[] | null
          contact_name: string | null
          email: string | null
          phone: string | null
          whatsapp: string | null
          cargo: string | null
          departamento: string | null
          city: string | null
          estados_atendidos: string[] | null
          cidades_atendidas: string[] | null
          tipo_transporte: string | null
          tipo_frete: string | null
          transportadora_validada: boolean | null
          categoria: string | null
          tipo_fornecedor: string | null
          prazo_entrega_medio: number | null
          tem_integracao: boolean | null
          sincronizado_em: string | null
        }
        Relationships: []
  },
  vw_colaboradores: {
        Row: {
          id: string | null
          nome: string | null
          nome_social: string | null
          nome_exibicao: string | null
          email: string | null
          telefone: string | null
          celular: string | null
          cargo: string | null
          departamento: string | null
          cbo: string | null
          data_admissao: string | null
          data_demissao: string | null
          status: string | null
          foto_url: string | null
          sincronizado_em: string | null
        }
        Relationships: []
  },
  promo_corridas_a_vincular: {
        Row: {
          criada_por: string | null
          loggi_corrida_id: string | null
          pedida_em: string | null
          situacao: string | null
          tipo: string | null
          ultimo_erro: string | null
          valor_maximo: number | null
        }
        Insert: {
          criada_por?: string | null
          loggi_corrida_id?: string | null
          pedida_em?: string | null
          situacao?: string | null
          tipo?: string | null
          ultimo_erro?: string | null
          valor_maximo?: number | null
        }
        Update: {
          criada_por?: string | null
          loggi_corrida_id?: string | null
          pedida_em?: string | null
          situacao?: string | null
          tipo?: string | null
          ultimo_erro?: string | null
          valor_maximo?: number | null
        }
        Relationships: []
  },
};
