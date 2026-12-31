import { inject, InjectionToken } from '@angular/core';
import { toObservable } from '@angular/core/rxjs-interop';

import { filter, NEVER, pairwise, type Observable } from 'rxjs';

import { ConnectionStore } from './state/connection.store';

export const CONNECTION_RESTORED = new InjectionToken<Observable<unknown>>('ConnectionRestored', {
    factory: () => NEVER,
});

export function injectConnectionRestored(): Observable<unknown> {
    return toObservable(inject(ConnectionStore).state).pipe(
        pairwise(),
        filter(([before, now]) => before !== 'connected' && now === 'connected'),
    );
}
