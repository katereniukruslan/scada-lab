import { InjectionToken } from '@angular/core';

export const NOW = new InjectionToken<() => Date>('NOW', {
    providedIn: 'root',
    factory: () => () => new Date(),
});
