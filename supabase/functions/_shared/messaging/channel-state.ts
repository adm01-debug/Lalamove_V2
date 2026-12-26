/** Etapa 59: estados de instancia que o Zapp reporta em `channel.status`. */
export const CHANNEL_STATES = ["connected", "connecting", "down"] as const;

export type ChannelState = (typeof CHANNEL_STATES)[number];
