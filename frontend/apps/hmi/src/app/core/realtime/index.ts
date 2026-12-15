// Public API of core/realtime: live channels to the SCADA server, the transport every domain uses; no domain knowledge
// (ADR-0007, ADR-0014). The transport itself (signalr/) stays inside; provideRealtime() picks it for app.config.ts.
export { CHANNEL_STATES, RealtimeChannels } from './realtime-channels';
export type { ChannelState, LiveFeed, Liveness, RealtimeChannel } from './realtime-channels';
export { provideRealtime } from './provide-realtime';
