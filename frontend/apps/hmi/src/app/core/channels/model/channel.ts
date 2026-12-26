import type { Signal } from '@angular/core';

import type { Observable } from 'rxjs';

import type { ChannelState } from './channel-state';

export type Liveness = 'waiting' | 'live' | 'interrupted';

export interface LiveFeed<T> {
    readonly liveness: Signal<Liveness>;
    readonly connected: Observable<void>;
    readonly messages: Observable<T>;
}

export interface ChannelConnection {
    readonly state: Signal<ChannelState>;
    readonly lostSince: Signal<Date | null>;
    readonly connected: Observable<void>;
    messages(name: string): Observable<unknown>;
    invoke(method: string, ...args: readonly unknown[]): Observable<void>;
    retryNow(): void;
}

export interface Channel extends ChannelConnection {
    feed<T>(name: string, parse: (message: unknown) => T): LiveFeed<T>;
}
