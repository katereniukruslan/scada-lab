import { formatDate } from '@angular/common';

const LOCALE = 'en-US';
const FORMATS = {
    time: 'HH:mm:ss',
    short: 'HH:mm',
    dateTime: 'd MMM, HH:mm:ss',
    day: 'd MMM',
    full: 'd MMMM y, zzzz',
};

export const workstationTimeFormat = {
    format: (time: Date, style: keyof typeof FORMATS): string => formatDate(time, FORMATS[style], LOCALE),
    zoneName: (time: Date): string => formatDate(time, 'z', LOCALE),
    offsetMs: (time: Date): number => -time.getTimezoneOffset() * 60_000,
};
