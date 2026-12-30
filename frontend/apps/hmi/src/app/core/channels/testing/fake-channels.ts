import { inject, Injectable, signal } from '@angular/core';

import { defer, filter, map, of, ReplaySubject, Subject, type Observable } from 'rxjs';

import { NOW } from '../../time';
import type { ChannelConnection } from '../model/channel';
import type { ChannelState } from '../model/channel-state';
import { ChannelRegistry } from '../state/channel-registry';

interface FakeChannel {
    readonly state: ReturnType<typeof signal<ChannelState>>;
    readonly lostSince: ReturnType<typeof signal<Date | null>>;
    readonly connected: ReplaySubject<void>;
    readonly messages: Subject<{ name: string; payload: unknown }>;
}

@Injectable()
export class FakeChannels extends ChannelRegistry {
    private readonly now = inject(NOW);
    private readonly fakes = new Map<string, FakeChannel>();

    public readonly invoked: string[] = [];
    public readonly retried: string[] = [];
    public readonly reconnected: string[] = [];
    public answer: () => Observable<void> = () => of(undefined);

    public setState(path: string, state: ChannelState): void {
        const fake = this.fake(path);
        fake.state.set(state);
        fake.lostSince.update((since) => (state === 'disconnected' ? (since ?? this.now()) : null));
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
            lostSince: signal<Date | null>(null),
            connected: new ReplaySubject<void>(1),
            messages: new Subject(),
        };
        this.fakes.set(path, fake);

        return {
            state: fake.state.asReadonly(),
            lostSince: fake.lostSince.asReadonly(),
            retryNow: () => {
                this.retried.push(path);
            },
            reconnect: () => {
                this.reconnected.push(path);
            },
            connected: fake.connected.asObservable(),
            messages: (name): Observable<unknown> =>
                fake.messages.pipe(
                    filter((message) => message.name === name),
                    map((message) => message.payload),
                ),
            invoke: (method, ...args): Observable<void> =>
                defer(() => {
                    this.invoked.push([method, ...args].join(' '));

                    return this.answer();
                }),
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
