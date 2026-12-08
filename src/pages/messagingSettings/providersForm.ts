import type { MessagingSettingsRow } from '@/hooks/useMessaging';

export interface SettingsForm {
  whatsapp_provider: string;
  sms_provider: string;
  sms_fallback_after_min: string;
  budget_reais: string;
  shadow_mode: boolean;
  pilot_mode: boolean;
}

export function toForm(row: MessagingSettingsRow): SettingsForm {
  return {
    whatsapp_provider: row.whatsapp_provider ?? 'off',
    sms_provider: row.sms_provider ?? 'none',
    sms_fallback_after_min: String(row.sms_fallback_after_min ?? 10),
    budget_reais: ((row.monthly_budget_cents ?? 0) / 100).toFixed(2),
    shadow_mode: row.shadow_mode !== false,
    pilot_mode: row.pilot_mode === true,
  };
}