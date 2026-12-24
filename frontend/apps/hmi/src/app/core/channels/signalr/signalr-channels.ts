import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';

import { map, Observable, ReplaySubject, switchMap, take } from 'rxjs';
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';

import { wakeUps } from '../../browser';
import { CHANNEL_CONFIG } from '../channel.config';
import type { ChannelConnection } from '../model/channel';
import type { ChannelState } from '../model/channel-state';
import { ChannelRegistry } from '../state/channel-registry';

/**
 * SignalR channels. A lost one stays disconnected until the network is back or the page is shown again: there are no
 * retries until their strategy is decided (docs/open-questions.md).
 *
 * Every attempt is a new connection with one time limit. SignalR's own reconnect reuses one connection and waits for
 * its WebSocket to open without a limit, and `stop()` waits for the same thing: one unanswered attempt, as after the
 * computer slept, ended reconnecting until the page was reloaded (ADR-0025).
 */
@Injectable()
export class SignalRChannels extends ChannelRegistry {
    private readonly destroyRef = inject(DestroyRef);
    private readonly config = inject(CHANNEL_CONFIG);
    private readonly wakeUps = wakeUps(inject(DOCUMENT));

    protected override connect(path: string): ChannelConnection {
        const { requestTimeoutMs } = this.config;
        const state = signal<ChannelState>('connecting');
        const connected = new ReplaySubject<void>(1);
        const current = new ReplaySubject<HubConnection>(1);

        let live: HubConnection | null = null;
        let lost = false;
        let close = (): void => undefined;
        let stopped = false;

        const attempt = (): void => {
            lost = false;
            const connection = this.build(path);
            close = () => {
                connection.stop().catch(() => undefined); // it is given up: how it ends does not matter
            };
            current.next(connection); // handlers first, so that no message is missed
            connection.onclose(() => {
                if (connection === live) disconnected(); // one that was given up may still open late and close
            });
            withDeadline(connection.start(), requestTimeoutMs).then(
                () => {
                    live = connection;
                    state.set('connected');
                    connected.next();
                },
                () => {
                    close();
                    disconnected();
                },
            );
        };

        const disconnected = (): void => {
            if (stopped) return;
            lost = true;
            state.set('disconnected');
        };

        // Nothing to do with an attempt under way or a live link.
        // TODO: after sleep the link may be dead but not yet noticed (up to serverTimeoutMs). This wake-up is then
        // ignored and the page stays offline. Remember it and make one attempt when that link closes.
        const awake = this.wakeUps.subscribe(() => {
            if (lost) attempt();
        });

        this.destroyRef.onDestroy(() => {
            stopped = true;
            awake.unsubscribe();
            close();
        });

        attempt();

        return {
            state: state.asReadonly(),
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

    private build(path: string): HubConnection {
        const { keepAliveMs, serverTimeoutMs, requestTimeoutMs } = this.config;

        return new HubConnectionBuilder()
            .withUrl(path, { timeout: requestTimeoutMs })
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
