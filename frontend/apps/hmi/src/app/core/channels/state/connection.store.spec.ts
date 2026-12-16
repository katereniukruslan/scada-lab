import { TestBed } from '@angular/core/testing';

import { FakeChannels } from '../testing/fake-channels';
import { ChannelRegistry } from './channel-registry';
import { ConnectionStore } from './connection.store';

function setUp(): { channels: FakeChannels; store: ConnectionStore } {
    TestBed.configureTestingModule({
        providers: [FakeChannels, { provide: ChannelRegistry, useExisting: FakeChannels }],
    });

    return { channels: TestBed.inject(FakeChannels), store: TestBed.inject(ConnectionStore) };
}

describe('ConnectionStore', () => {
    it('claims nothing while no screen opened a channel', () => {
        expect(setUp().store.state()).toBeNull();
    });

    it('follows the state of an open channel', () => {
        const { channels, store } = setUp();
        channels.open('/hubs/telemetry');

        channels.setState('/hubs/telemetry', 'connected');

        expect(store.state()).toBe('connected');
    });

    it('never hides a broken channel behind a healthy one', () => {
        const { channels, store } = setUp();
        channels.open('/hubs/telemetry');
        channels.open('/hubs/alarms');

        channels.setState('/hubs/telemetry', 'connected');
        channels.setState('/hubs/alarms', 'reconnecting');

        expect(store.state()).toBe('reconnecting');
    });
});
