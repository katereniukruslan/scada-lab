import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { RealtimeChannels } from './realtime-channels';
import { SignalRChannels } from './signalr/signalr-channels';

/** The transport behind RealtimeChannels, for app.config.ts: SignalR (ADR-0006). Replace it here, nowhere else. */
export function provideRealtime(): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: RealtimeChannels, useClass: SignalRChannels }]);
}
