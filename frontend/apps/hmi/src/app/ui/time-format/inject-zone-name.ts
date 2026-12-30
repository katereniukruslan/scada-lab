import { inject } from '@angular/core';

import { TIME_FORMAT } from './time-format';

/** For the head of a column with times. Asked again with every update: a screen left open sees the clocks change. */
export function injectZoneName(): () => string {
    const timeFormat = inject(TIME_FORMAT);

    return () => timeFormat.zoneName();
}
