import { Injectable, signal } from '@angular/core';

import { filter, map, ReplaySubject, Subject, type Observable } from 'rxjs';

import type { ChannelConnection } from '../model/channel';
import type { ChannelState } from '../model/channel-state';
import { ChannelRegistry } from '../state/channel-registry';

interface FakeChannel {
    readonly state: ReturnType<typeof signal<ChannelState>>;
    readonly connected: ReplaySubject<void>;
    readonly messages: Subject<{ name: string; payload: unknown }>;
}

/**
 * Channels without a network, for tests: a test sets each channel's state and sends its messages. Only specs
 * import it.
 */
@Injectable()
export class FakeChannels extends ChannelRegistry {
    private readonly fakes = new Map<string, FakeChannel>();

    /** Sets the state of an open channel; `connected` also emits a (re)connect. */
    public setState(path: string, state: ChannelState): void {
        const fake = this.fake(path);
        fake.state.set(state);
        if (state === 'connected') {
            fake.connected.next();
        }
    }

    public send(path: string, name: string, payload: unknown): void {
        this.fake(path).messages.next({ name, payload });
    }

    protected override connect(path: string): ChannelConnection {
        const fake: FakeChannel = {
            state: signal<ChannelState>('connecting'),
            connected: new ReplaySubject<void>(1),
            messages: new Subject(),
        };
        this.fakes.set(path, fake);

        return {
            state: fake.state.asReadonly(),
            connected: fake.connected.asObservable(),
            messages: (name): Observable<unknown> =>
                fake.messages.pipe(
                    filter((message) => message.name === name),
                    map((message) => message.payload),
                ),
        };
    }

    private fake(path: string): FakeChannel {
        const fake = this.fakes.get(path);

        if (fake === undefined) {
            throw new Error(`No channel is open at ${path}.`);
        }

        return fake;
    }
}
