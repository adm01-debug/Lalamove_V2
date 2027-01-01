import type { Database, Json } from "../types";

export type lalamove_pedido_t = {
  lalamove_order_replacements: {
        Row: {
          created_at: string
          id: string
          new_lalamove_id: string
          order_id: string
          previous_lalamove_id: string
          raw_payload: Json
          reason: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          new_lalamove_id: string
          order_id: string
          previous_lalamove_id: string
          raw_payload?: Json
          reason?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          new_lalamove_id?: string
          order_id?: string
          previous_lalamove_id?: string
          raw_payload?: Json
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lalamove_order_replacements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_order_replacements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_operator_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_order_replacements_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_safe_view"
            referencedColumns: ["id"]
          },
        ]
  },
  lalamove_orders: {
        Row: {
          actual_delivery: string | null
          approach_eta_min: number | null
          approach_radius_m: number | null
          archive_reason: string | null
          archived_at: string | null
          archived_by: string | null
          auto_notify_supplier: boolean | null
          cancellation_notes: string | null
          cancellation_reason: string | null
          cancelled_at: string | null
          cancelled_by: string | null
          cost_center: string | null
          created_at: string
          currency: string
          custom_rating: number | null
          customer_name: string
          customer_phone: string | null
          delay_minutes: number | null
          delivery_address: string
          delivery_address_components: Json | null
          delivery_latitude: number | null
          delivery_longitude: number | null
          delivery_place_id: string | null
          department: string | null
          distance_meters: number | null
          driver_id: string | null
          driver_lalamove_id: string | null
          driver_name: string | null
          driver_phone: string | null
          driver_plate: string | null
          duration_minutes: number | null
          estimated_delivery: string | null
          geocode_match_confidence: string | null
          geocode_precision: string | null
          geocode_provider: string | null
          id: string
          internal_notes: string | null
          internal_order_id: string | null
          internal_status: string | null
          is_urgent: boolean | null
          lalamove_id: string
          lalamove_status: string | null
          metadata: Json | null
          notify_delivery_contact: boolean | null
          outcome: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address: string
          pickup_address_components: Json | null
          pickup_contact_name: string | null
          pickup_contact_phone: string | null
          pickup_latitude: number | null
          pickup_longitude: number | null
          pickup_place_id: string | null
          pod_received: boolean | null
          priority_fee: number | null
          priority_fee_currency: string | null
          priority_fee_updated_at: string | null
          quotation_expires_at: string | null
          quotation_id: string | null
          requires_address_review: boolean
          requires_pod: boolean | null
          route_deviation_threshold_minutes: number | null
          scheduled_at: string | null
          service_type: string | null
          share_link: string | null
          source: string | null
          spa_category_id: number | null
          spa_id: number | null
          stalled_threshold_minutes: number | null
          status: Database["public"]["Enums"]["order_status"]
          supplier_contact: string | null
          tags: string[] | null
          total_cost: number
          updated_at: string
          vehicle_type: Database["public"]["Enums"]["vehicle_type"]
        }
        Insert: {
          actual_delivery?: string | null
          approach_eta_min?: number | null
          approach_radius_m?: number | null
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          auto_notify_supplier?: boolean | null
          cancellation_notes?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cost_center?: string | null
          created_at?: string
          currency?: string
          custom_rating?: number | null
          customer_name: string
          customer_phone?: string | null
          delay_minutes?: number | null
          delivery_address: string
          delivery_address_components?: Json | null
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          delivery_place_id?: string | null
          department?: string | null
          distance_meters?: number | null
          driver_id?: string | null
          driver_lalamove_id?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          driver_plate?: string | null
          duration_minutes?: number | null
          estimated_delivery?: string | null
          geocode_match_confidence?: string | null
          geocode_precision?: string | null
          geocode_provider?: string | null
          id?: string
          internal_notes?: string | null
          internal_order_id?: string | null
          internal_status?: string | null
          is_urgent?: boolean | null
          lalamove_id: string
          lalamove_status?: string | null
          metadata?: Json | null
          notify_delivery_contact?: boolean | null
          outcome?: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address: string
          pickup_address_components?: Json | null
          pickup_contact_name?: string | null
          pickup_contact_phone?: string | null
          pickup_latitude?: number | null
          pickup_longitude?: number | null
          pickup_place_id?: string | null
          pod_received?: boolean | null
          priority_fee?: number | null
          priority_fee_currency?: string | null
          priority_fee_updated_at?: string | null
          quotation_expires_at?: string | null
          quotation_id?: string | null
          requires_address_review?: boolean
          requires_pod?: boolean | null
          route_deviation_threshold_minutes?: number | null
          scheduled_at?: string | null
          service_type?: string | null
          share_link?: string | null
          source?: string | null
          spa_category_id?: number | null
          spa_id?: number | null
          stalled_threshold_minutes?: number | null
          status?: Database["public"]["Enums"]["order_status"]
          supplier_contact?: string | null
          tags?: string[] | null
          total_cost?: number
          updated_at?: string
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"]
        }
        Update: {
          actual_delivery?: string | null
          approach_eta_min?: number | null
          approach_radius_m?: number | null
          archive_reason?: string | null
          archived_at?: string | null
          archived_by?: string | null
          auto_notify_supplier?: boolean | null
          cancellation_notes?: string | null
          cancellation_reason?: string | null
          cancelled_at?: string | null
          cancelled_by?: string | null
          cost_center?: string | null
          created_at?: string
          currency?: string
          custom_rating?: number | null
          customer_name?: string
          customer_phone?: string | null
          delay_minutes?: number | null
          delivery_address?: string
          delivery_address_components?: Json | null
          delivery_latitude?: number | null
          delivery_longitude?: number | null
          delivery_place_id?: string | null
          department?: string | null
          distance_meters?: number | null
          driver_id?: string | null
          driver_lalamove_id?: string | null
          driver_name?: string | null
          driver_phone?: string | null
          driver_plate?: string | null
          duration_minutes?: number | null
          estimated_delivery?: string | null
          geocode_match_confidence?: string | null
          geocode_precision?: string | null
          geocode_provider?: string | null
          id?: string
          internal_notes?: string | null
          internal_order_id?: string | null
          internal_status?: string | null
          is_urgent?: boolean | null
          lalamove_id?: string
          lalamove_status?: string | null
          metadata?: Json | null
          notify_delivery_contact?: boolean | null
          outcome?: Database["public"]["Enums"]["delivery_outcome"] | null
          pickup_address?: string
          pickup_address_components?: Json | null
          pickup_contact_name?: string | null
          pickup_contact_phone?: string | null
          pickup_latitude?: number | null
          pickup_longitude?: number | null
          pickup_place_id?: string | null
          pod_received?: boolean | null
          priority_fee?: number | null
          priority_fee_currency?: string | null
          priority_fee_updated_at?: string | null
          quotation_expires_at?: string | null
          quotation_id?: string | null
          requires_address_review?: boolean
          requires_pod?: boolean | null
          route_deviation_threshold_minutes?: number | null
          scheduled_at?: string | null
          service_type?: string | null
          share_link?: string | null
          source?: string | null
          spa_category_id?: number | null
          spa_id?: number | null
          stalled_threshold_minutes?: number | null
          status?: Database["public"]["Enums"]["order_status"]
          supplier_contact?: string | null
          tags?: string[] | null
          total_cost?: number
          updated_at?: string
          vehicle_type?: Database["public"]["Enums"]["vehicle_type"]
        }
        Relationships: [
          {
            foreignKeyName: "lalamove_orders_driver_id_fkey"
            columns: ["driver_id"]
            isOneToOne: false
            referencedRelation: "driver_stats_cache"
            referencedColumns: ["driver_id"]
          },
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
  lalamove_stop_proofs: {
        Row: {
          created_at: string
          delivery_code: string | null
          delivery_code_status: string | null
          id: string
          order_id: string
          pod_delivered_at: string | null
          pod_image_url: string | null
          pod_status: string | null
          pop_image_url: string | null
          pop_picked_up_at: string | null
          pop_status: string | null
          raw_payload: Json
          stop_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          delivery_code?: string | null
          delivery_code_status?: string | null
          id?: string
          order_id: string
          pod_delivered_at?: string | null
          pod_image_url?: string | null
          pod_status?: string | null
          pop_image_url?: string | null
          pop_picked_up_at?: string | null
          pop_status?: string | null
          raw_payload?: Json
          stop_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          delivery_code?: string | null
          delivery_code_status?: string | null
          id?: string
          order_id?: string
          pod_delivered_at?: string | null
          pod_image_url?: string | null
          pod_status?: string | null
          pop_image_url?: string | null
          pop_picked_up_at?: string | null
          pop_status?: string | null
          raw_payload?: Json
          stop_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "lalamove_stop_proofs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_stop_proofs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_operator_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_stop_proofs_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_safe_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_stop_proofs_stop_id_fkey"
            columns: ["stop_id"]
            isOneToOne: true
            referencedRelation: "lalamove_stops"
            referencedColumns: ["id"]
          },
        ]
  },
  lalamove_stops: {
        Row: {
          address: string
          address_components: Json | null
          arrived_at: string | null
          completed_at: string | null
          contact_name: string | null
          contact_phone: string | null
          created_at: string
          geocode_match_confidence: string | null
          geocode_precision: string | null
          id: string
          latitude: number | null
          longitude: number | null
          order_id: string
          place_id: string | null
          pod_delivered_at: string | null
          pod_image_url: string | null
          pod_status: string | null
          remarks: string | null
          stop_id: string | null
          stop_index: number
        }
        Insert: {
          address: string
          address_components?: Json | null
          arrived_at?: string | null
          completed_at?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          geocode_match_confidence?: string | null
          geocode_precision?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          order_id: string
          place_id?: string | null
          pod_delivered_at?: string | null
          pod_image_url?: string | null
          pod_status?: string | null
          remarks?: string | null
          stop_id?: string | null
          stop_index: number
        }
        Update: {
          address?: string
          address_components?: Json | null
          arrived_at?: string | null
          completed_at?: string | null
          contact_name?: string | null
          contact_phone?: string | null
          created_at?: string
          geocode_match_confidence?: string | null
          geocode_precision?: string | null
          id?: string
          latitude?: number | null
          longitude?: number | null
          order_id?: string
          place_id?: string | null
          pod_delivered_at?: string | null
          pod_image_url?: string | null
          pod_status?: string | null
          remarks?: string | null
          stop_id?: string | null
          stop_index?: number
        }
        Relationships: [
          {
            foreignKeyName: "lalamove_stops_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_stops_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_operator_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_stops_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_safe_view"
            referencedColumns: ["id"]
          },
        ]
  },
  pedido_telefones_digitados: {
        Row: {
          id: number
          informado_em: string
          informado_por: string | null
          nome: string | null
          order_id: string
          origem: string
          papel: string
          stop_index: number | null
          telefone: string
        }
        Insert: {
          id?: never
          informado_em?: string
          informado_por?: string | null
          nome?: string | null
          order_id: string
          origem?: string
          papel: string
          stop_index?: number | null
          telefone: string
        }
        Update: {
          id?: never
          informado_em?: string
          informado_por?: string | null
          nome?: string | null
          order_id?: string
          origem?: string
          papel?: string
          stop_index?: number | null
          telefone?: string
        }
        Relationships: [
          {
            foreignKeyName: "pedido_telefones_digitados_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
        ]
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
          loggi_corrida_id: string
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
        Relationships: [
          {
            foreignKeyName: "promo_corrida_do_loggi_lalamove_order_id_fkey"
            columns: ["lalamove_order_id"]
            isOneToOne: true
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
        ]
  },
};
