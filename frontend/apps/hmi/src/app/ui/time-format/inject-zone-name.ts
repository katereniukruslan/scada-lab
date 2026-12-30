import { inject } from '@angular/core';

import { TIME_FORMAT } from './time-format';

export function injectZoneName(): () => string {
    const timeFormat = inject(TIME_FORMAT);

    return () => timeFormat.zoneName();
}
