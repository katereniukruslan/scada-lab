import { type Signal, computed, signal } from '@angular/core';
import { type Observable, map } from 'rxjs';

export const CHANNEL_STATES = ['connected', 'connecting', 'reconnecting', 'disconnected'] as const;

export type ChannelState = (typeof CHANNEL_STATES)[number];

export type Liveness = 'waiting' | 'live' | 'interrupted';

export interface LiveFeed<T> {
  readonly liveness: Signal<Liveness>;
  readonly connected: Observable<void>;
  readonly messages: Observable<T>;
}

export interface ChannelConnection {
  readonly state: Signal<ChannelState>;
  readonly connected: Observable<void>;
  messages(name: string): Observable<unknown>;
}

export interface RealtimeChannel extends ChannelConnection {
  feed<T>(name: string, parse: (message: unknown) => T): LiveFeed<T>;
}

const LIVENESS: Record<ChannelState, Liveness> = {
  connecting: 'waiting',
  connected: 'live',
  reconnecting: 'interrupted',
  disconnected: 'interrupted',
};

export abstract class RealtimeChannels {
  private readonly channels = signal<ReadonlyMap<string, RealtimeChannel>>(new Map());

  public readonly opened: Signal<readonly RealtimeChannel[]> = computed(() => [...this.channels().values()]);

  public open(path: string): RealtimeChannel {
    const existing = this.channels().get(path);
    if (existing !== undefined) {
      return existing;
    }
    const channel = withFeeds(this.connect(path));
    this.channels.update((channels) => new Map(channels).set(path, channel));
    return channel;
  }

  protected abstract connect(path: string): ChannelConnection;
}

function withFeeds(connection: ChannelConnection): RealtimeChannel {
  const liveness = computed(() => LIVENESS[connection.state()]);
  return {
    state: connection.state,
    connected: connection.connected,
    messages: (name) => connection.messages(name),
    feed: (name, parse) => ({
      liveness,
      connected: connection.connected,
      messages: connection.messages(name).pipe(map(parse)),
    }),
  };
}
