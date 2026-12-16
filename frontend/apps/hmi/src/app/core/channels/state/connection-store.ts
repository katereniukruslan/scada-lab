import { computed, inject } from '@angular/core';

import { signalStore, withComputed } from '@ngrx/signals';

import type { ChannelState } from '../model/channel-state';
import { worstOf } from '../model/worst-of';
import { ChannelRegistry } from './channel-registry';

export const ConnectionStore = signalStore(
    { providedIn: 'root' },
    withComputed(() => {
        const channels = inject(ChannelRegistry);

        return {
            state: computed((): ChannelState | null => worstOf(channels.opened().map((channel) => channel.state()))),
        };
    }),
);

export type ConnectionStore = InstanceType<typeof ConnectionStore>;
