import { formatDate } from '@angular/common';
import { inject, LOCALE_ID } from '@angular/core';

const FORMATS = {
    time: 'HH:mm:ss',
    short: 'HH:mm',
    dateTime: 'd MMM, HH:mm:ss',
    day: 'd MMM',
    full: 'd MMMM y, zzzz',
};

/** The same on every workstation. A factory for a provider: call it in an injection context. */
export function utcTime() {
    return {
        format: formatter('UTC'),
        zoneName: (): string => 'UTC',
        offsetMs: (): number => 0,
    };
}

/**
 * The clock on the wall of this workstation. A factory for a provider: call it in an injection context. Angular knows
 * offsets, but no names like Europe/Warsaw, so there is no factory for another place.
 */
export function workstationTime() {
    const locale = inject(LOCALE_ID);

    return {
        format: formatter(undefined),
        zoneName: (time: Date): string => formatDate(time, 'z', locale),
        offsetMs: (time: Date): number => -time.getTimezoneOffset() * 60_000,
    };
}

function formatter(timezone: string | undefined): (time: Date, style: keyof typeof FORMATS) => string {
    const locale = inject(LOCALE_ID);

    return (time, style) => formatDate(time, FORMATS[style], locale, timezone);
}
