import { type EnvironmentProviders, makeEnvironmentProviders } from '@angular/core';
import { RealtimeChannels } from './realtime-channels';
import { SignalRChannels } from './signalr/signalr-channels';

export function provideRealtime(): EnvironmentProviders {
  return makeEnvironmentProviders([{ provide: RealtimeChannels, useClass: SignalRChannels }]);
}
