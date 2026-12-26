import type { Json } from "../types";

export type lalamove_t = {
  lalamove_priority_fee_history: {
        Row: {
          changed_by: string | null
          created_at: string
          currency: string
          id: string
          lalamove_order_id: string
          new_fee: number
          order_id: string
          previous_fee: number | null
          reason: string | null
        }
        Insert: {
          changed_by?: string | null
          created_at?: string
          currency?: string
          id?: string
          lalamove_order_id: string
          new_fee: number
          order_id: string
          previous_fee?: number | null
          reason?: string | null
        }
        Update: {
          changed_by?: string | null
          created_at?: string
          currency?: string
          id?: string
          lalamove_order_id?: string
          new_fee?: number
          order_id?: string
          previous_fee?: number | null
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "lalamove_priority_fee_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_priority_fee_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_operator_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_priority_fee_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_safe_view"
            referencedColumns: ["id"]
          },
        ]
  },
  lalamove_status_history: {
        Row: {
          change_reason: string | null
          changed_by: string | null
          created_at: string
          id: string
          metadata: Json | null
          notes: string | null
          old_status: string | null
          order_id: string
          status: string
        }
        Insert: {
          change_reason?: string | null
          changed_by?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          notes?: string | null
          old_status?: string | null
          order_id: string
          status: string
        }
        Update: {
          change_reason?: string | null
          changed_by?: string | null
          created_at?: string
          id?: string
          metadata?: Json | null
          notes?: string | null
          old_status?: string | null
          order_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "lalamove_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "lalamove_orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_operator_view"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lalamove_status_history_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders_safe_view"
            referencedColumns: ["id"]
          },
        ]
  },
  lalamove_cotacao_ref: {
        Row: {
          created_at: string
          pedido_referencia: string | null
          quotation_id: string
          service_type: string | null
          tel_coleta: string | null
          tel_entrega: string | null
          updated_at: string
        }
        Insert: {
          created_at?: string
          pedido_referencia?: string | null
          quotation_id: string
          service_type?: string | null
          tel_coleta?: string | null
          tel_entrega?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          pedido_referencia?: string | null
          quotation_id?: string
          service_type?: string | null
          tel_coleta?: string | null
          tel_entrega?: string | null
          updated_at?: string
        }
        Relationships: []
  },
};
