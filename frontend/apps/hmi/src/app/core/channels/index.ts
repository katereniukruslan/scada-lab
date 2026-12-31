export { provideChannels } from './channels.provider';
export { CHANNEL_STATES, type ChannelState } from './model/channel-state';
export type { LiveFeed, Channel } from './model/channel';
export { describeIssues, type ParseResult } from './model/parse-result';
export { ChannelRegistry } from './state/channel-registry';
export { staleUnlessConnected } from './stale-unless-connected';
export { CONNECTION_RESTORED } from './connection-restored';
export { ConnectionStore } from './state/connection.store';
