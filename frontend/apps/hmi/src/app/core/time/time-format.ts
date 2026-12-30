import { formatDate } from '@angular/common';
import { inject, LOCALE_ID } from '@angular/core';

import { NOW } from './now';

const FORMATS = {
    time: 'HH:mm:ss',
    short: 'HH:mm',
    dateTime: 'd MMM, HH:mm:ss',
    day: 'd MMM',
    full: 'd MMMM y, zzzz',
};

export function utcTime() {
    return {
        format: formatter('UTC'),
        zoneName: (): string => 'UTC',
        offsetMs: (): number => 0,
    };
}

export function workstationTime() {
    const locale = inject(LOCALE_ID);
    const now = inject(NOW);

    return {
        format: formatter(undefined),
        zoneName: (time = now()): string => formatDate(time, 'z', locale),
        offsetMs: (time: Date): number => -time.getTimezoneOffset() * 60_000,
    };
}

function formatter(timezone: string | undefined): (time: Date, style: keyof typeof FORMATS) => string {
    const locale = inject(LOCALE_ID);

    return (time, style) => formatDate(time, FORMATS[style], locale, timezone);
}
