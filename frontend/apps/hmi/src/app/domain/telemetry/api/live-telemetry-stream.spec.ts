import { TestBed } from '@angular/core/testing';

import { Subject, throwError } from 'rxjs';

import { ChannelRegistry } from '../../../core/channels';
import { FakeChannels } from '../../../core/channels/testing/fake-channels';
import { liveTelemetryStream } from './live-telemetry-stream';

const PATH = '/hubs/telemetry';

function setUp() {
    TestBed.configureTestingModule({
        providers: [FakeChannels, { provide: ChannelRegistry, useExisting: FakeChannels }],
    });
    const channels = TestBed.inject(FakeChannels);
    const stream = TestBed.runInInjectionContext(liveTelemetryStream);
    const seen: string[] = [];
    stream.connected.subscribe(() => seen.push('connected'));
    stream.messages.subscribe((message) => seen.push(message.ok ? 'message' : message.error));

    return { channels, seen, connection: stream.state };
}

describe('liveTelemetryStream (ADR-0038)', () => {
    it('is connected only when the hub has confirmed the subscription', () => {
        const { channels, seen } = setUp();
        const answer = new Subject<void>();
        channels.answer = () => answer;

        channels.setState(PATH, 'connected');
        expect(channels.invoked).toEqual(['Subscribe all']);
        expect(seen).toEqual([]);

        answer.next();
        expect(seen).toEqual(['connected']);
    });

    it('subscribes again after a reconnect: a new connection has no subscriptions', () => {
        const { channels, seen } = setUp();

        channels.setState(PATH, 'connected');
        channels.setState(PATH, 'connected');

        expect(channels.invoked).toEqual(['Subscribe all', 'Subscribe all']);
        expect(seen).toEqual(['connected', 'connected']);
    });

    it('reports a refused subscription and tries again on the next connection', () => {
        const { channels, seen } = setUp();
        const accept = channels.answer;
        channels.answer = () => throwError(() => new Error('Method does not exist.'));
        channels.setState(PATH, 'connected');
        expect(seen).toEqual(['Subscribe all: Error: Method does not exist.']);

        channels.answer = accept;
        channels.setState(PATH, 'connected');
        expect(seen.at(-1)).toBe('connected');
    });

    it('is not live again before the new subscription is confirmed: changes were lost meanwhile', () => {
        const { channels, connection } = setUp();
        channels.setState(PATH, 'connected');
        expect(connection()).toBe('connected');

        const answer = new Subject<void>();
        channels.answer = () => answer;
        channels.setState(PATH, 'disconnected');
        expect(connection()).toBe('disconnected');
        channels.setState(PATH, 'connected');
        expect(connection()).toBe('connecting');

        answer.next();
        expect(connection()).toBe('connected');
    });

    it('does not call a connection lost during the subscription a refusal', () => {
        const { channels, seen } = setUp();
        const answer = new Subject<void>();
        channels.answer = () => answer;
        channels.setState(PATH, 'connected');

        channels.setState(PATH, 'disconnected');
        answer.error(new Error('The connection was closed.'));

        expect(seen).toEqual([]);
    });
});
