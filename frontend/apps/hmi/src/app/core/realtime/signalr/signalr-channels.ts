import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { type HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';
import { Observable, ReplaySubject } from 'rxjs';
import { type ChannelConnection, type ChannelState, RealtimeChannels } from '../realtime-channels';

// Automatic reconnect: at once, after 2 s, after 5 s; then the connection closes and the slow loop takes over.
// Source: the SignalR JavaScript client, withAutomaticReconnect(retryDelays) and onclose (Microsoft Learn,
// "ASP.NET Core SignalR JavaScript client", Reconnect clients).
const QUICK_RETRIES_MS = [0, 2_000, 5_000];
const SLOW_RETRY_MS = 10_000;

@Injectable()
export class SignalRChannels extends RealtimeChannels {
  private readonly destroyRef = inject(DestroyRef);

  protected override connect(path: string): ChannelConnection {
    const connection = new HubConnectionBuilder()
      .withUrl(path)
      .withAutomaticReconnect(QUICK_RETRIES_MS)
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
            timer = setTimeout(start, SLOW_RETRY_MS);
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
        timer = setTimeout(start, SLOW_RETRY_MS);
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
