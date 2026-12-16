import { DestroyRef, inject, Injectable, signal } from '@angular/core';

import { Observable, ReplaySubject } from 'rxjs';
import { HubConnectionBuilder, LogLevel, type HubConnection } from '@microsoft/signalr';

import { CHANNEL_CONFIG } from '../channel-config';
import type { ChannelConnection } from '../model/channel';
import type { ChannelState } from '../model/channel-state';
import { ChannelRegistry } from '../state/channel-registry';

@Injectable()
export class SignalRChannels extends ChannelRegistry {
    private readonly destroyRef = inject(DestroyRef);
    private readonly config = inject(CHANNEL_CONFIG);

    protected override connect(path: string): ChannelConnection {
        const { keepAliveMs, serverTimeoutMs, requestTimeoutMs, quickRetriesMs, slowRetryMs } = this.config;
        const connection = new HubConnectionBuilder()
            .withUrl(path, { timeout: requestTimeoutMs })
            .withServerTimeout(serverTimeoutMs)
            .withKeepAliveInterval(keepAliveMs)
            .withAutomaticReconnect([...quickRetriesMs])
            .configureLogging(LogLevel.Warning)
            .build();

        const state = signal<ChannelState>('connecting');
        const connected = new ReplaySubject<void>(1);
        let timer: ReturnType<typeof setTimeout> | undefined;
        let stopped = false;

        const start = (): void => {
            connection.start().then(
                () => {
                    state.set('connected');
                    connected.next();
                },
                () => {
                    state.set('disconnected');
                    if (!stopped) {
                        timer = setTimeout(start, slowRetryMs);
                    }
                },
            );
        };

        connection.onreconnecting(() => {
            state.set('reconnecting');
        });

        connection.onreconnected(() => {
            state.set('connected');
            connected.next();
        });

        connection.onclose(() => {
            state.set('disconnected');

            if (!stopped) {
                timer = setTimeout(start, slowRetryMs);
            }
        });

        this.destroyRef.onDestroy(() => {
            stopped = true;
            clearTimeout(timer);
            void connection.stop();
        });

        start();

        return {
            state: state.asReadonly(),
            connected: connected.asObservable(),
            messages: (name) => listen(connection, name),
        };
    }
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
