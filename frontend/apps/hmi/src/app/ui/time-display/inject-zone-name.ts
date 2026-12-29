import { inject } from '@angular/core';

import { TIME_DISPLAY } from './time-display';

/** For the head of a column with times. Asked again with every update: a screen left open sees the clocks change. */
export function injectZoneName(): () => string {
    const display = inject(TIME_DISPLAY);

    return () => display.zoneName(new Date());
}
