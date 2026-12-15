// Canais que `dispatch` (index.ts) sabe enviar. O Bitrix24 saiu do despacho do
// sistema de alertas: aviso a colaborador interno e WhatsApp entregue pelo Zapp
// Web V2 (`notify_whatsapp` + `whatsapp_numbers`). O CHECK de fallback_channel no
// banco ainda aceita o valor antigo (migration 20260712221144) e continua sendo
// recusado aqui, com motivo registrado em alerts_sent.
export const FALLBACK_CHANNELS = ["whatsapp", "email", "slack", "sms", "n8n"] as const;
export type FallbackChannel = (typeof FALLBACK_CHANNELS)[number];

/** Um valor de fallback_channel só pode ser despachado se `dispatch` o conhece. */
export function isFallbackChannelSuportado(
  canal: string | null | undefined,
): canal is FallbackChannel {
  return !!canal && (FALLBACK_CHANNELS as readonly string[]).includes(canal);
}