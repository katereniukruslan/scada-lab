import type { Signal } from '@angular/core';

import type { Observable } from 'rxjs';

import type { ChannelState } from './channel-state';

export type Liveness = 'waiting' | 'live' | 'interrupted';

export interface LiveFeed<TMessage> {
    readonly liveness: Signal<Liveness>;
    readonly connected: Observable<void>;
    readonly messages: Observable<TMessage>;
}

export interface ChannelConnection {
    readonly state: Signal<ChannelState>;
    readonly lostSince: Signal<Date | null>;
    readonly connected: Observable<void>;
    messages(name: string): Observable<unknown>;
    invoke(method: string, ...args: readonly unknown[]): Observable<void>;
    retryNow(): void;
    /** Replaces the link by a new one, that takes the present session. */
    reconnect(): void;
}

export interface Channel extends Omit<ChannelConnection, 'reconnect'> {
    feed<TMessage>(name: string, parse: (message: unknown) => TMessage): LiveFeed<TMessage>;
}
