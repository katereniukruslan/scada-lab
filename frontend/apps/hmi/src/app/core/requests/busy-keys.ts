import { computed, signal } from '@angular/core';

import { defer, finalize, type MonoTypeOperatorFunction } from 'rxjs';

export function busyKeys<TKey extends string>() {
    // A key is here once for every request with it that is still on its way.
    const keys = signal<readonly TKey[]>([]);

    function end(key: TKey): void {
        const ended = keys().indexOf(key);
        keys.update((busy) => busy.filter((_key, index) => index !== ended));
    }

    function track<TAnswer>(key: TKey): MonoTypeOperatorFunction<TAnswer> {
        return (request) =>
            defer(() => {
                keys.update((busy) => [...busy, key]);

                return request;
            }).pipe(
                finalize(() => {
                    end(key);
                }),
            );
    }

    return {
        any: computed(() => keys().length > 0),
        has: (key: TKey): boolean => keys().includes(key),
        track,
    };
}
