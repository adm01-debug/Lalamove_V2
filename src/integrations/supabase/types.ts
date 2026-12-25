export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

import type { acesso_t } from "./types/acesso.tables";
import type { alerts_t } from "./types/alerts.tables";
import type { contrato_t } from "./types/contrato.tables";
import type { credenciais_t } from "./types/credenciais.tables";
import type { drivers_t } from "./types/drivers.tables";
import type { externos_t } from "./types/externos.tables";
import type { functions_t } from "./types/functions.tables";
import type { geo_t } from "./types/geo.tables";
import type { lalamove_api_t } from "./types/lalamove_api.tables";
import type { lalamove_pedido_t } from "./types/lalamove_pedido.tables";
import type { lalamove_t } from "./types/lalamove.tables";
import type { mensageria_t } from "./types/mensageria.tables";
import type { pedidos_t } from "./types/pedidos.tables";
import type { risco_t } from "./types/risco.tables";
import type { sistema_t } from "./types/sistema.tables";
import type { tracking_t } from "./types/tracking.tables";
import type { views_t } from "./types/views.tables";

export type Database = {
  __InternalSupabase: {
    PostgrestVersion: "14.15"
  }
  public: {
<<<<<<< HEAD
    Tables: acesso_t & alerts_t & contrato_t & credenciais_t & drivers_t &
=======
    Tables: acesso_t & alerts_t & bitrix24_t & contrato_t & credenciais_t & drivers_t &
>>>>>>> origin/claude/fix-lote-edge-front-261217-2145
      externos_t & geo_t & lalamove_t & lalamove_api_t & lalamove_pedido_t & mensageria_t & pedidos_t &
      risco_t & sistema_t & tracking_t;
    Views: views_t;
    Functions: functions_t;
    Enums: {
      alert_severity: "INFO" | "WARNING" | "CRITICAL"
      alert_type:
        | "DRIVER_BLOCKED"
        | "ROUTE_DEVIATION"
        | "DRIVER_STOPPED"
        | "LATE_DELIVERY"
        | "APPROVAL_REQUIRED"
        | "ORDER_CANCELLED"
        | "INTEGRATION_FAILURE"
        | "DRIVER_APPROACHING_PICKUP"
        | "DRIVER_ARRIVED_PICKUP"
        | "DRIVER_APPROACHING_DELIVERY"
        | "DRIVER_ARRIVED_DELIVERY"
        | "ETA_DELAY"
        | "SUPPLIER_DELAY_NOTICE"
        | "MISSING_POD"
        | "GEO_BUDGET_WARNING"
        | "DRIVER_ASSIGNED"
        | "DRIVER_NO_CONFIRMATION"
        | "MESSAGING_BUDGET_WARNING"
        | "MESSAGING_BUDGET_EXCEEDED"
        | "MESSAGING_FAILURE_RATE"
        | "MESSAGING_CALLBACK_STUCK"
        | "MESSAGING_CHANNEL_DOWN"
        | "OPERATOR_ATTENTION"
        | "DRIVER_OPT_OUT"
        | "NAVIGATION_REGRESSION"
      app_role: "admin" | "manager" | "operator" | "viewer"
      approval_priority: "LOW" | "MEDIUM" | "HIGH" | "URGENT" | "CRITICAL"
      approval_status: "PENDING" | "APPROVED" | "REJECTED"
      delivery_outcome:
        | "SUCCESS"
        | "FAILED"
        | "DAMAGED"
        | "STOLEN"
        | "LATE"
        | "WRONG_ADDRESS"
        | "CUSTOMER_UNAVAILABLE"
      driver_status:
        | "APPROVED"
        | "PENDING_APPROVAL"
        | "BLOCKED"
        | "WHITELIST"
        | "BLACKLIST"
      incident_severity: "LOW" | "MEDIUM" | "HIGH" | "CRITICAL"
      incident_type:
        | "ROUTE_DEVIATION"
        | "LONG_STOP"
        | "LATE_DELIVERY"
        | "CUSTOMER_COMPLAINT"
        | "DAMAGE"
        | "OTHER"
      order_status:
        | "PENDING"
        | "MATCHED"
        | "ON_GOING"
        | "PICKED_UP"
        | "COMPLETED"
        | "CANCELLED"
        | "REJECTED"
        | "EXPIRED"
        | "QUOTED"
        | "ASSIGNING_DRIVER"
        | "DELIVERING"
      vehicle_type: "MOTORCYCLE" | "CAR" | "VAN" | "TRUCK",
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      alert_severity: ["INFO", "WARNING", "CRITICAL"],
      alert_type: [
        "DRIVER_BLOCKED",
        "ROUTE_DEVIATION",
        "DRIVER_STOPPED",
        "LATE_DELIVERY",
        "APPROVAL_REQUIRED",
        "ORDER_CANCELLED",
        "INTEGRATION_FAILURE",
        "DRIVER_APPROACHING_PICKUP",
        "DRIVER_ARRIVED_PICKUP",
        "DRIVER_APPROACHING_DELIVERY",
        "DRIVER_ARRIVED_DELIVERY",
        "ETA_DELAY",
        "SUPPLIER_DELAY_NOTICE",
        "MISSING_POD",
        "GEO_BUDGET_WARNING",
        "DRIVER_ASSIGNED",
        "DRIVER_NO_CONFIRMATION",
        "MESSAGING_BUDGET_WARNING",
        "MESSAGING_BUDGET_EXCEEDED",
        "MESSAGING_FAILURE_RATE",
        "MESSAGING_CALLBACK_STUCK",
        "MESSAGING_CHANNEL_DOWN",
        "OPERATOR_ATTENTION",
        "DRIVER_OPT_OUT",
        "NAVIGATION_REGRESSION",
      ],
      app_role: ["admin", "manager", "operator", "viewer"],
      approval_priority: ["LOW", "MEDIUM", "HIGH", "URGENT", "CRITICAL"],
      approval_status: ["PENDING", "APPROVED", "REJECTED"],
      delivery_outcome: [
        "SUCCESS",
        "FAILED",
        "DAMAGED",
        "STOLEN",
        "LATE",
        "WRONG_ADDRESS",
        "CUSTOMER_UNAVAILABLE",
      ],
      driver_status: [
        "APPROVED",
        "PENDING_APPROVAL",
        "BLOCKED",
        "WHITELIST",
        "BLACKLIST",
      ],
      incident_severity: ["LOW", "MEDIUM", "HIGH", "CRITICAL"],
      incident_type: [
        "ROUTE_DEVIATION",
        "LONG_STOP",
        "LATE_DELIVERY",
        "CUSTOMER_COMPLAINT",
        "DAMAGE",
        "OTHER",
      ],
      order_status: [
        "PENDING",
        "MATCHED",
        "ON_GOING",
        "PICKED_UP",
        "COMPLETED",
        "CANCELLED",
        "REJECTED",
        "EXPIRED",
        "QUOTED",
        "ASSIGNING_DRIVER",
        "DELIVERING",
      ],
      vehicle_type: ["MOTORCYCLE", "CAR", "VAN", "TRUCK"],
    },
  },
} as const
