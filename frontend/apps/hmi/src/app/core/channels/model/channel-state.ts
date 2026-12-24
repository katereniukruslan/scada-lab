export const CHANNEL_STATES = ['connected', 'connecting', 'disconnected'] as const;

export type ChannelState = (typeof CHANNEL_STATES)[number];
