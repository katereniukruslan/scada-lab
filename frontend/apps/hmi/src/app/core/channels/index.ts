export { provideChannels } from './channels.provider';
export { CHANNEL_STATES, type ChannelState } from './model/channel-state';
export type { LiveFeed, Liveness, Channel } from './model/channel';
export { ChannelRegistry } from './state/channel-registry';
export { injectRetrySchedule } from './inject-retry-schedule';
export { ConnectionStore } from './state/connection.store';
export { DEFAULT_CHANNEL_CONFIG, CHANNEL_CONFIG } from './channel.config';
export type { ChannelConfig } from './channel.config';
