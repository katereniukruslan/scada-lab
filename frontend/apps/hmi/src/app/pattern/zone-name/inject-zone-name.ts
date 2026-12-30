import { inject } from '@angular/core';

import { NOW } from '../../core/time';
import { TIME_FORMAT } from '../../ui';

export function injectZoneName(): () => string {
    const now = inject(NOW);
    const timeFormat = inject(TIME_FORMAT);

    return () => timeFormat.zoneName(now());
}
