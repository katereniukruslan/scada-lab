import { TestBed } from '@angular/core/testing';

import { FakeChannels } from '../testing/fake-channels';
import { ChannelRegistry } from './channel-registry';
import { ConnectionStore } from './connection.store';

function setUp(): { channels: FakeChannels; store: ConnectionStore } {
    TestBed.configureTestingModule({
        providers: [ConnectionStore, FakeChannels, { provide: ChannelRegistry, useExisting: FakeChannels }],
    });

    return { channels: TestBed.inject(FakeChannels), store: TestBed.inject(ConnectionStore) };
}

describe('ConnectionStore', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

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
        channels.setState('/hubs/alarms', 'connecting');

        expect(store.state()).toBe('connecting');
    });

    it('calls a loss long only after 30 s, and takes it back with the link', () => {
        vi.useFakeTimers();
        const { channels, store } = setUp();
        channels.open('/hubs/telemetry');
        const lostAt = new Date();
        channels.setState('/hubs/telemetry', 'disconnected');
        TestBed.tick();

        vi.advanceTimersByTime(29_000);
        expect(store.longLostSince()).toBeNull();

        vi.advanceTimersByTime(1_000);
        expect(store.longLostSince()).toEqual(lostAt);

        channels.setState('/hubs/telemetry', 'connected');
        TestBed.tick();
        expect(store.longLostSince()).toBeNull();
    });

    it('says nothing about a short restart of the server', () => {
        vi.useFakeTimers();
        const { channels, store } = setUp();
        channels.open('/hubs/telemetry');
        channels.setState('/hubs/telemetry', 'disconnected');
        TestBed.tick();
        vi.advanceTimersByTime(10_000);
        channels.setState('/hubs/telemetry', 'connected');
        TestBed.tick();

        vi.advanceTimersByTime(60_000);

        expect(store.longLostSince()).toBeNull();
    });

    it('tries every channel at once when asked', () => {
        const { channels, store } = setUp();
        channels.open('/hubs/telemetry');
        channels.open('/hubs/alarms');

        store.retryNow();

        expect(channels.retried).toEqual(['/hubs/telemetry', '/hubs/alarms']);
    });

    it('opens every channel anew for the next user', () => {
        const { channels, store } = setUp();
        channels.open('/hubs/telemetry');
        channels.open('/hubs/alarms');

        store.reconnect();

        expect(channels.reconnected).toEqual(['/hubs/telemetry', '/hubs/alarms']);
    });
});
