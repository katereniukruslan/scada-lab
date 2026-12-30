import { DestroyRef, inject, Injectable, signal } from '@angular/core';

import { map, Observable, ReplaySubject, switchMap, take } from 'rxjs';
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';

import { NOW } from '../../time';
import { CHANNEL_CONFIG } from '../channel.config';
import { injectRetrySchedule } from '../inject-retry-schedule';
import type { ChannelConnection } from '../model/channel';
import type { ChannelState } from '../model/channel-state';
import { ChannelRegistry } from '../state/channel-registry';
import { socketOfAttempt } from './socket-of-attempt';

@Injectable()
export class SignalRChannels extends ChannelRegistry {
    private readonly destroyRef = inject(DestroyRef);
    private readonly config = inject(CHANNEL_CONFIG);
    private readonly now = inject(NOW);
    private readonly retrySchedule = injectRetrySchedule();

    protected override connect(path: string): ChannelConnection {
        const { requestTimeoutMs, serverTimeoutMs } = this.config;

        const state = signal<ChannelState>('connecting');
        const lostSince = signal<Date | null>(null);
        const connected = new ReplaySubject<void>(1);
        const current = new ReplaySubject<HubConnection>(1);

        let latest: HubConnection | null = null;
        let live: HubConnection | null = null;
        let liveSince = 0;
        let close = (): void => undefined;

        const attempt = (): void => {
            const socket = socketOfAttempt();
            const connection = this.build(path, socket.WebSocket);
            latest = connection;
            close = () => {
                connection.stop().catch(() => undefined); // it is given up: how it ends does not matter
                socket.giveUp(); // after stop(), or SignalR would go on with another transport
            };
            current.next(connection); // handlers first, so that no message is missed
            connection.onclose(() => {
                if (connection !== live) return; // one that was given up may still open late and close
                // Only a link that held counts as a recovery: a server that drops every link must not be tried each second.
                if (performance.now() - liveSince >= serverTimeoutMs) retries.recovered();
                disconnected();
            });
            withDeadline(connection.start(), requestTimeoutMs).then(
                () => {
                    if (connection !== latest) return;
                    live = connection;
                    liveSince = performance.now();
                    state.set('connected');
                    lostSince.set(null);
                    connected.next();
                },
                () => {
                    if (connection !== latest) return;
                    close();
                    disconnected();
                },
            );
        };

        const retries = this.retrySchedule(attempt);

        const disconnected = (): void => {
            state.set('disconnected');
            lostSince.update((since) => since ?? this.now());
            retries.failed();
        };

        this.destroyRef.onDestroy(() => {
            close();
        });

        attempt();

        return {
            state: state.asReadonly(),
            lostSince: lostSince.asReadonly(),
            retryNow: () => {
                retries.now();
            },
            reconnect: () => {
                live = null; // the end of this link is not a loss
                state.update((now) => (now === 'connected' ? 'connecting' : now)); // but nothing is live until the next one
                close();
                retries.recovered();
                attempt();
            },
            connected: connected.asObservable(),
            messages: (name) => current.pipe(switchMap((connection) => listen(connection, name))),
            invoke: (method, ...args) =>
                current.pipe(
                    take(1),
                    switchMap((connection) => connection.invoke<unknown>(method, ...args)),
                    map(() => undefined),
                ),
        };
    }

    private build(path: string, socket: typeof WebSocket): HubConnection {
        const { keepAliveMs, serverTimeoutMs, requestTimeoutMs } = this.config;

        // SignalR reads `WebSocket` but leaves it out of its types: the spec fails if an update drops it.
        const options = { timeout: requestTimeoutMs, WebSocket: socket };

        return new HubConnectionBuilder()
            .withUrl(path, options)
            .withServerTimeout(serverTimeoutMs)
            .withKeepAliveInterval(keepAliveMs)
            .configureLogging(LogLevel.Warning)
            .build();
    }
}

function withDeadline(started: Promise<void>, deadlineMs: number): Promise<void> {
    return new Promise((resolve, reject) => {
        const deadline = setTimeout(() => {
            reject(new Error(`No connection within ${String(deadlineMs)} ms.`));
        }, deadlineMs);

        started.then(resolve, reject).finally(() => {
            clearTimeout(deadline);
        });
    });
}

function listen(connection: HubConnection, method: string): Observable<unknown> {
    return new Observable<unknown>((subscriber) => {
        const handler = (message: unknown): void => {
            subscriber.next(message);
        };

        connection.on(method, handler);

        return () => {
            connection.off(method, handler);
        };
    });
}
