import { computed, signal } from '@angular/core';

import { defer, finalize, type MonoTypeOperatorFunction } from 'rxjs';

export function runningCommands() {
    // A key is here once for every command with it that still runs.
    const keys = signal<readonly string[]>([]);

    function end(key: string): void {
        const ended = keys().indexOf(key);
        keys.update((running) => running.filter((_key, index) => index !== ended));
    }

    function track<TAnswer>(key: string): MonoTypeOperatorFunction<TAnswer> {
        return (command) =>
            defer(() => {
                keys.update((running) => [...running, key]);

                return command;
            }).pipe(
                finalize(() => {
                    end(key);
                }),
            );
    }

    return {
        any: computed(() => keys().length > 0),
        has: (key: string): boolean => keys().includes(key),
        track,
    };
}
