// Canais que `dispatch` (index.ts) sabe enviar. O Bitrix24 fica de fora de
// proposito: ele precisa de bitrix24_user_ids numericos (notify_bitrix24_task),
// nao de um destinatario em texto — por isso nao serve como fallback_channel,
// embora o CHECK do banco ainda o aceite (migration 20260712221144).
export const FALLBACK_CHANNELS = ["whatsapp", "email", "slack", "sms", "n8n"] as const;
export type FallbackChannel = (typeof FALLBACK_CHANNELS)[number];

/** Um valor de fallback_channel só pode ser despachado se `dispatch` o conhece. */
export function isFallbackChannelSuportado(
  canal: string | null | undefined,
): canal is FallbackChannel {
  return !!canal && (FALLBACK_CHANNELS as readonly string[]).includes(canal);
}