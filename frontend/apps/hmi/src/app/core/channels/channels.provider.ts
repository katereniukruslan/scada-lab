import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { NEVER, type Observable } from 'rxjs';

import { CHANNEL_CONFIG, DEFAULT_CHANNEL_CONFIG, type ChannelConfig } from './channel.config';
import { CONNECTION_RESTORED, injectConnectionRestored } from './connection-restored';
import { RECONNECT_ON } from './reconnect-on';
import { SignalRChannels } from './signalr/signalr-channels';
import { ChannelRegistry } from './state/channel-registry';
import { ConnectionStore } from './state/connection.store';

interface ChannelOptions extends Partial<ChannelConfig> {
    readonly reconnectOn?: () => Observable<unknown>;
}

export function provideChannels({
    reconnectOn = () => NEVER,
    ...overrides
}: ChannelOptions = {}): EnvironmentProviders {
    return makeEnvironmentProviders([
        { provide: CHANNEL_CONFIG, useValue: { ...DEFAULT_CHANNEL_CONFIG, ...overrides } },
        { provide: RECONNECT_ON, useFactory: reconnectOn },
        { provide: ChannelRegistry, useClass: SignalRChannels },
        ConnectionStore,
        { provide: CONNECTION_RESTORED, useFactory: injectConnectionRestored },
    ]);
}
