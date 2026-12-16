export const CHANNEL_STATES = ['connected', 'connecting', 'reconnecting', 'disconnected'] as const;

export type ChannelState = (typeof CHANNEL_STATES)[number];
