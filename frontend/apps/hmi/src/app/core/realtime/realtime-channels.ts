import { type Signal, computed, signal } from '@angular/core';
import { type Observable, map } from 'rxjs';

/**
 * Every state a channel can be in, from best to worst.
 * - `connected`: messages arrive.
 * - `connecting`: the first attempt after the browser opened the HMI.
 * - `reconnecting`: the channel broke a moment ago; the transport retries at once.
 * - `disconnected`: the server is not reachable; the transport keeps trying.
 */
export const CHANNEL_STATES = ['connected', 'connecting', 'reconnecting', 'disconnected'] as const;

export type ChannelState = (typeof CHANNEL_STATES)[number];

/** Is a live stream flowing: not yet, yes, or broken (the last values stay, rule 2). Later: 'replay'. */
export type Liveness = 'waiting' | 'live' | 'interrupted';

/** One kind of message from one channel, as a domain reads it: no transport type, nothing about channels. */
export interface LiveFeed<T> {
  readonly liveness: Signal<Liveness>;
  /** Each (re)connect: messages sent while the channel was down are lost, the reader resynchronises (ADR-0006). */
  readonly connected: Observable<void>;
  readonly messages: Observable<T>;
}

/** What a transport gives for one channel: its state, its (re)connects and its raw messages by name. */
export interface ChannelConnection {
  readonly state: Signal<ChannelState>;
  /** Emits on every (re)connect; late subscribers get the last one. */
  readonly connected: Observable<void>;
  /** The payload of every message `name`, unchecked: the reader parses it at its boundary (ADR-0015). */
  messages(name: string): Observable<unknown>;
}

/** One open channel to the SCADA server. */
export interface RealtimeChannel extends ChannelConnection {
  /** The messages `name`, parsed by `parse`, with the channel's liveness: what a domain's port is made of. */
  feed<T>(name: string, parse: (message: unknown) => T): LiveFeed<T>;
}

const LIVENESS: Record<ChannelState, Liveness> = {
  connecting: 'waiting',
  connected: 'live',
  reconnecting: 'interrupted',
  disconnected: 'interrupted',
};

/**
 * Live channels from the browser to the SCADA server: the port every domain uses (telemetry now; alarms, events and
 * command results later). One channel per path for the life of the app (CLAUDE.md, rule 5: ten components do not open
 * ten connections). A transport only connects; provideRealtime() picks it (SignalR today).
 *
 * Design: template method — this class decides what every transport shares (one channel per path, the list of open
 * channels, liveness, feeds); a subclass decides how to connect. The abstract class is also the DI token, like
 * Angular's TitleStrategy.
 */
export abstract class RealtimeChannels {
  private readonly channels = signal<ReadonlyMap<string, RealtimeChannel>>(new Map());

  /** The channels opened so far. */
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

  /** Connects to one channel and keeps it connected for the life of the app. */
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
