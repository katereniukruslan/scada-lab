import { computed, inject } from '@angular/core';

import { map, of, pipe, switchMap, tap, timer } from 'rxjs';
import { patchState, signalStore, withComputed, withHooks, withMethods, withProps, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';

import { CHANNEL_CONFIG } from '../channel.config';
import type { ChannelState } from '../model/channel-state';
import { worstOf } from '../model/worst-of';
import { ChannelRegistry } from './channel-registry';

export const ConnectionStore = signalStore(
    /** When the link was lost, once that is long ago: a short restart of the server is not worth a banner (ADR-0025). */
    withState<{ longLostSince: Date | null }>({ longLostSince: null }),
    withProps(() => ({ _channels: inject(ChannelRegistry), _config: inject(CHANNEL_CONFIG) })),
    withComputed(({ _channels }) => ({
        state: computed((): ChannelState | null => worstOf(_channels.opened().map((channel) => channel.state()))),
        _lostSince: computed(() =>
            _channels
                .opened()
                .map((channel) => channel.lostSince())
                .reduce((first, since) => (first === null || (since !== null && since < first) ? since : first), null),
        ),
    })),
    withMethods((store) => ({
        /** Does not wait for the pause between two attempts to end. */
        retryNow(): void {
            for (const channel of store._channels.opened()) {
                channel.retryNow();
            }
        },
        reconnect(): void {
            for (const channel of store._channels.opened()) {
                channel.reconnect();
            }
        },
        _watch: rxMethod<Date | null>(
            pipe(
                switchMap((since) =>
                    since === null ? of(null) : timer(store._config.longLossMs).pipe(map(() => since)),
                ),
                tap((longLostSince) => {
                    patchState(store, { longLostSince });
                }),
            ),
        ),
    })),
    withHooks({
        onInit(store) {
            store._watch(store._lostSince);
        },
    }),
);

export type ConnectionStore = InstanceType<typeof ConnectionStore>;
