import { computed, inject, type Signal } from '@angular/core';

import { ConnectionStore } from '../../core/channels';
import type { StatusMessage } from '../../ui';

export function screenStatus(...messages: readonly (() => StatusMessage | null)[]): Signal<StatusMessage | null> {
    const connection = inject(ConnectionStore);

    return computed(() => {
        if (connection.longLostSince() !== null) return null;

        for (const message of messages) {
            const found = message();

            if (found !== null) return found;
        }

        return null;
    });
}
