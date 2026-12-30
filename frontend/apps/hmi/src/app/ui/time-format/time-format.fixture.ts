import { formatDate } from '@angular/common';

import type { TimeFormat, TimeStyle } from './time-format';

const FORMATS: Record<TimeStyle, string> = {
    time: 'HH:mm:ss',
    short: 'HH:mm',
    dateTime: 'd MMM, HH:mm:ss',
    day: 'd MMM',
    full: 'd MMMM y, zzzz',
};

function fixture(timezone: string, name: string, offsetMs: number): TimeFormat {
    return {
        format: (time, style) => formatDate(time, FORMATS[style], 'en-US', timezone),
        zoneName: () => name,
        offsetMs: () => offsetMs,
    };
}

export const UTC_FIXTURE = fixture('UTC', 'UTC', 0);

export const HOUR_AHEAD_FIXTURE = fixture('+0100', 'GMT+1', 3_600_000);
