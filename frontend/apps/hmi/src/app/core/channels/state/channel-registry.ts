import { computed, inject, signal, type Signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { map } from 'rxjs';

import type { Channel, ChannelConnection, Liveness } from '../model/channel';
import type { ChannelState } from '../model/channel-state';
import { RECONNECT_ON } from '../reconnect-on';

const LIVENESS: Record<ChannelState, Liveness> = {
    connecting: 'waiting',
    connected: 'live',
    disconnected: 'interrupted',
};

export abstract class ChannelRegistry {
    private readonly channels = signal<ReadonlyMap<string, Channel>>(new Map());
    private readonly connections: ChannelConnection[] = [];

    public readonly opened: Signal<readonly Channel[]> = computed(() => [...this.channels().values()]);

    public constructor() {
        inject(RECONNECT_ON)
            .pipe(takeUntilDestroyed())
            .subscribe(() => {
                for (const connection of this.connections) connection.reconnect();
            });
    }

    public open(path: string): Channel {
        const existing = this.channels().get(path);

        if (existing !== undefined) {
            return existing;
        }
        const connection = this.connect(path);
        const channel = withFeeds(connection);
        this.connections.push(connection);
        this.channels.update((channels) => new Map(channels).set(path, channel));

        return channel;
    }

    protected abstract connect(path: string): ChannelConnection;
}

function withFeeds(connection: ChannelConnection): Channel {
    const liveness = computed(() => LIVENESS[connection.state()]);

    return {
        state: connection.state,
        lostSince: connection.lostSince,
        connected: connection.connected,
        messages: (name) => connection.messages(name),
        invoke: (method, ...args) => connection.invoke(method, ...args),
        retryNow: () => {
            connection.retryNow();
        },
        feed: (name, parse) => ({
            liveness,
            connected: connection.connected,
            messages: connection.messages(name).pipe(map(parse)),
        }),
    };
}
