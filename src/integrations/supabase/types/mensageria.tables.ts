import type { Json } from "../types";

export type mensageria_t = {
  message_templates: {
        Row: {
          body: string
          channel: string
          created_at: string
          event: string
          id: string
          is_active: boolean
          key: string
          max_length: number | null
          role: string
          updated_at: string
          updated_by: string | null
          variables: string[]
          version: number
        }
        Insert: {
          body: string
          channel: string
          created_at?: string
          event: string
          id?: string
          is_active?: boolean
          key: string
          max_length?: number | null
          role?: string
          updated_at?: string
          updated_by?: string | null
          variables?: string[]
          version?: number
        }
        Update: {
          body?: string
          channel?: string
          created_at?: string
          event?: string
          id?: string
          is_active?: boolean
          key?: string
          max_length?: number | null
          role?: string
          updated_at?: string
          updated_by?: string | null
          variables?: string[]
          version?: number
        }
        Relationships: []
  },
  messaging_settings: {
        Row: {
          id: boolean
          monthly_budget_cents: number
          pilot_mode: boolean
          quiet_hours_by_role: Json
          shadow_mode: boolean
          sms_fallback_after_min: number
          sms_provider: string
          updated_at: string
          updated_by: string | null
          whatsapp_provider: string
        }
        Insert: {
          id?: boolean
          monthly_budget_cents?: number
          pilot_mode?: boolean
          quiet_hours_by_role?: Json
          shadow_mode?: boolean
          sms_fallback_after_min?: number
          sms_provider?: string
          updated_at?: string
          updated_by?: string | null
          whatsapp_provider?: string
        }
        Update: {
          id?: boolean
          monthly_budget_cents?: number
          pilot_mode?: boolean
          quiet_hours_by_role?: Json
          shadow_mode?: boolean
          sms_fallback_after_min?: number
          sms_provider?: string
          updated_at?: string
          updated_by?: string | null
          whatsapp_provider?: string
        }
        Relationships: []
  },
  messaging_usage: {
        Row: {
          channel: string
          cost_cents: number
          day: string
          messages: number
          provider: string
          segments: number
          updated_at: string
        }
        Insert: {
          channel: string
          cost_cents?: number
          day: string
          messages?: number
          provider: string
          segments?: number
          updated_at?: string
        }
        Update: {
          channel?: string
          cost_cents?: number
          day?: string
          messages?: number
          provider?: string
          segments?: number
          updated_at?: string
        }
        Relationships: []
  },
  notification_messages: {
        Row: {
          alert_id: string | null
          attempt: number
          body_preview: string | null
          channel: string
          client_message_id: string | null
          cost_cents: number | null
          created_at: string
          delivered_at: string | null
          direction: string
          driver_id: string | null
          error_code: string | null
          event: string
          expires_at: string | null
          failed_at: string | null
          fallback_of: string | null
          id: string
          metadata: Json
          occurred_at: string | null
          order_id: string | null
          provider: string | null
          provider_message_id: string | null
          provider_sequence: number | null
          read_at: string | null
          recipient_phone: string | null
          role: string
          segments: number | null
          sent_at: string | null
          status: string
          stop_id: string | null
          template_key: string | null
          template_version: number | null
          updated_at: string
        }
        Insert: {
          alert_id?: string | null
          attempt?: number
          body_preview?: string | null
          channel: string
          client_message_id?: string | null
          cost_cents?: number | null
          created_at?: string
          delivered_at?: string | null
          direction?: string
          driver_id?: string | null
          error_code?: string | null
          event: string
          expires_at?: string | null
          failed_at?: string | null
          fallback_of?: string | null
          id?: string
          metadata?: Json
          occurred_at?: string | null
          order_id?: string | null
          provider?: string | null
          provider_message_id?: string | null
          provider_sequence?: number | null
          read_at?: string | null
          recipient_phone?: string | null
          role: string
          segments?: number | null
          sent_at?: string | null
          status?: string
          stop_id?: string | null
          template_key?: string | null
          template_version?: number | null
          updated_at?: string
        }
        Update: {
          alert_id?: string | null
          attempt?: number
          body_preview?: string | null
          channel?: string
          client_message_id?: string | null
          cost_cents?: number | null
          created_at?: string
          delivered_at?: string | null
          direction?: string
          driver_id?: string | null
          error_code?: string | null
          event?: string
          expires_at?: string | null
          failed_at?: string | null
          fallback_of?: string | null
          id?: string
          metadata?: Json
          occurred_at?: string | null
          order_id?: string | null
          provider?: string | null
          provider_message_id?: string | null
          provider_sequence?: number | null
          read_at?: string | null
          recipient_phone?: string | null
          role?: string
          segments?: number | null
          sent_at?: string | null
          status?: string
          stop_id?: string | null
          template_key?: string | null
          template_version?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_messages_alert_id_fkey"
            columns: ["alert_id"]
            isOneToOne: false
            referencedRelation: "alerts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_messages_fallback_of_fkey"
            columns: ["fallback_of"]
            isOneToOne: false
            referencedRelation: "notification_messages"
            referencedColumns: ["id"]
          },
        ]
  },
  notification_optouts: {
        Row: {
          created_at: string
          created_by: string | null
          phone: string
          reason: string
        }
        Insert: {
          created_at?: string
          created_by?: string | null
          phone: string
          reason: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          phone?: string
          reason?: string
        }
        Relationships: []
  },
  notification_routes: {
        Row: {
          channels: string[]
          event: string
          fallback_after_min: number
          is_enabled: boolean
          reply_timeout_min: number | null
          requires_reply: boolean
          role: string
          updated_at: string
          updated_by: string | null
        }
        Insert: {
          channels?: string[]
          event: string
          fallback_after_min?: number
          is_enabled?: boolean
          reply_timeout_min?: number | null
          requires_reply?: boolean
          role: string
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          channels?: string[]
          event?: string
          fallback_after_min?: number
          is_enabled?: boolean
          reply_timeout_min?: number | null
          requires_reply?: boolean
          role?: string
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
  },
  webhook_events: {
        Row: {
          error_message: string | null
          event_type: string
          id: string
          idempotency_key: string | null
          lalamove_order_id: string | null
          processed: boolean | null
          processed_at: string | null
          raw_payload: Json
          received_at: string
        }
        Insert: {
          error_message?: string | null
          event_type: string
          id?: string
          idempotency_key?: string | null
          lalamove_order_id?: string | null
          processed?: boolean | null
          processed_at?: string | null
          raw_payload: Json
          received_at?: string
        }
        Update: {
          error_message?: string | null
          event_type?: string
          id?: string
          idempotency_key?: string | null
          lalamove_order_id?: string | null
          processed?: boolean | null
          processed_at?: string | null
          raw_payload?: Json
          received_at?: string
        }
        Relationships: []
    }
};
