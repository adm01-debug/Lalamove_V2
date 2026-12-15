// Canais que `dispatch` (index.ts) sabe enviar. O Zapp fica de fora de
// proposito: o CHECK de `fallback_channel` no banco nao aceita 'zapp'
// (migration 20260712221144), entao gravar esse valor seria recusado antes de
// o despacho acontecer. Mensagens aos colaboradores saem pelo Zapp via
// `notify_zapp_message` + `zapp_recipients`, nao como fallback.
export const FALLBACK_CHANNELS = ["whatsapp", "email", "slack", "sms", "n8n"] as const;
export type FallbackChannel = (typeof FALLBACK_CHANNELS)[number];

/** Um valor de fallback_channel só pode ser despachado se `dispatch` o conhece. */
export function isFallbackChannelSuportado(
  canal: string | null | undefined,
): canal is FallbackChannel {
  return !!canal && (FALLBACK_CHANNELS as readonly string[]).includes(canal);
}