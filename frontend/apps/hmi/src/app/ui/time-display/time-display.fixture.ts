import { formatDate } from '@angular/common';

import type { TimeDisplay, TimeStyle } from './time-display';

const FORMATS: Record<TimeStyle, string> = {
    time: 'HH:mm:ss',
    short: 'HH:mm',
    dateTime: 'd MMM, HH:mm:ss',
    day: 'd MMM',
    full: 'd MMMM y, zzzz',
};

function fixture(timezone: string, name: string, offsetMs: number): TimeDisplay {
    return {
        format: (time, style) => formatDate(time, FORMATS[style], 'en-US', timezone),
        zoneName: () => name,
        offsetMs: () => offsetMs,
    };
}

/** For tests of ui/: the application has its own, in core/time. */
export const UTC_FIXTURE = fixture('UTC', 'UTC', 0);

/** Another zone, the same on every machine. */
export const HOUR_AHEAD_FIXTURE = fixture('+0100', 'GMT+1', 3_600_000);
