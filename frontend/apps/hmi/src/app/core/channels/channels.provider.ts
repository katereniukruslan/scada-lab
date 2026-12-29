import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { CHANNEL_CONFIG, DEFAULT_CHANNEL_CONFIG, type ChannelConfig } from './channel.config';
import { SignalRChannels } from './signalr/signalr-channels';
import { ChannelRegistry } from './state/channel-registry';
import { ConnectionStore } from './state/connection.store';

export function provideChannels(overrides: Partial<ChannelConfig> = {}): EnvironmentProviders {
    return makeEnvironmentProviders([
        { provide: CHANNEL_CONFIG, useValue: { ...DEFAULT_CHANNEL_CONFIG, ...overrides } },
        { provide: ChannelRegistry, useClass: SignalRChannels },
        ConnectionStore,
    ]);
}
