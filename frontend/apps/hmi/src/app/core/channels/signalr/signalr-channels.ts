import { DestroyRef, DOCUMENT, inject, Injectable, signal } from '@angular/core';

import { Observable, ReplaySubject, switchMap } from 'rxjs';
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';

import { wakeUps } from '../../browser';
import { CHANNEL_CONFIG } from '../channel.config';
import type { ChannelConnection } from '../model/channel';
import type { ChannelState } from '../model/channel-state';
import { ChannelRegistry } from '../state/channel-registry';

/**
 * SignalR channels that reconnect for as long as the page lives.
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
        const { requestTimeoutMs, quickRetriesMs, slowRetryMs } = this.config;
        const state = signal<ChannelState>('connecting');
        const connected = new ReplaySubject<void>(1);
        const current = new ReplaySubject<HubConnection>(1);
        let quickRetries: readonly number[] = []; // only a link that worked is worth quick retries
        let timer: ReturnType<typeof setTimeout> | undefined;
        let close = (): void => undefined;
        let stopped = false;

        const attempt = (): void => {
            timer = undefined;
            const connection = this.build(path);
            close = () => {
                connection.stop().catch(() => undefined); // it is given up: how it ends does not matter
            };
            current.next(connection); // handlers first, so that no message is missed
            connection.onclose(() => {
                quickRetries = quickRetriesMs;
                retry();
            });
            withDeadline(connection.start(), requestTimeoutMs).then(
                () => {
                    state.set('connected');
                    connected.next();
                },
                () => {
                    close();
                    retry();
                },
            );
        };

        const retry = (): void => {
            if (stopped) return;
            const [delay, ...rest] = quickRetries;
            quickRetries = rest;
            state.set(delay === undefined ? 'disconnected' : 'reconnecting');
            timer = setTimeout(attempt, delay ?? slowRetryMs);
        };

        // Only cuts the wait short: with an attempt under way or a live link there is no timer.
        const awake = this.wakeUps.subscribe(() => {
            if (timer === undefined) return;
            clearTimeout(timer);
            attempt();
        });

        this.destroyRef.onDestroy(() => {
            stopped = true;
            awake.unsubscribe();
            clearTimeout(timer);
            close();
        });

        attempt();

        return {
            state: state.asReadonly(),
            connected: connected.asObservable(),
            messages: (name) => current.pipe(switchMap((connection) => listen(connection, name))),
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
