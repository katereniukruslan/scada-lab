import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { CHANNEL_CONFIG, DEFAULT_CHANNEL_CONFIG, type ChannelConfig } from './channel-config';
import { SignalRChannels } from './signalr/signalr-channels';
import { ChannelRegistry } from './state/channel-registry';

/** The live transport of the app; `overrides` replace single values of the defaults (ADR-0025). */
export function provideChannels(overrides: Partial<ChannelConfig> = {}): EnvironmentProviders {
    return makeEnvironmentProviders([
        { provide: CHANNEL_CONFIG, useValue: { ...DEFAULT_CHANNEL_CONFIG, ...overrides } },
        { provide: ChannelRegistry, useClass: SignalRChannels },
    ]);
}
