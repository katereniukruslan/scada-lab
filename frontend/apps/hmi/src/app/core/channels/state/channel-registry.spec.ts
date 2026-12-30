import { TestBed } from '@angular/core/testing';

import { Subject } from 'rxjs';

import { RECONNECT_ON } from '../reconnect-on';
import { FakeChannels } from '../testing/fake-channels';
import { ChannelRegistry } from './channel-registry';

function setUp(): FakeChannels {
    TestBed.configureTestingModule({
        providers: [FakeChannels, { provide: ChannelRegistry, useExisting: FakeChannels }],
    });

    return TestBed.inject(FakeChannels);
}

describe('ChannelRegistry', () => {
    it('opens one channel per path, however many readers ask (rule 5)', () => {
        const channels = setUp();

        const first = channels.open('/hubs/telemetry');
        const second = channels.open('/hubs/telemetry');

        expect(second).toBe(first);
        expect(channels.opened()).toHaveLength(1);
    });

    it.each([
        ['connecting', 'waiting'],
        ['connected', 'live'],
        ['disconnected', 'interrupted'],
    ] as const)('a %s channel gives a %s feed', (state, liveness) => {
        const channels = setUp();
        const feed = channels.open('/hubs/telemetry').feed('TagsChanged', String);

        channels.setState('/hubs/telemetry', state);

        expect(feed.liveness()).toBe(liveness);
    });

    it('feeds only the messages of its name, parsed', () => {
        const channels = setUp();
        const received: number[] = [];
        channels
            .open('/hubs/telemetry')
            .feed('TagsChanged', Number)
            .messages.subscribe((value) => received.push(value));

        channels.send('/hubs/telemetry', 'TagsChanged', '7');
        channels.send('/hubs/telemetry', 'Other', '8');

        expect(received).toEqual([7]);
    });

    it('replaces the link of every open channel when the application says so', () => {
        const reconnectOn = new Subject<void>();
        TestBed.configureTestingModule({ providers: [{ provide: RECONNECT_ON, useValue: reconnectOn }] });
        const channels = setUp();
        channels.open('/hubs/telemetry');
        channels.open('/hubs/alarms');

        reconnectOn.next();

        expect(channels.reconnected).toEqual(['/hubs/telemetry', '/hubs/alarms']);
    });
});
