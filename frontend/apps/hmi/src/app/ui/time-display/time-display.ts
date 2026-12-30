import { InjectionToken } from '@angular/core';

/** `short` is for an axis, `full` for a title: the date with the zone. */
export type TimeStyle = 'time' | 'short' | 'dateTime' | 'day' | 'full';

/** What a component with a date needs. How it is done, the zone and the formats, is the business of who provides it. */
export interface TimeDisplay {
    readonly format: (time: Date, style: TimeStyle) => string;
    /** The name and the offset change with the season, so they need the moment. Without one the name is the present one. */
    readonly zoneName: (time?: Date) => string;
    /** What to add to UTC to get the time on the clock. */
    readonly offsetMs: (time: Date) => number;
}

/**
 * A component takes it from the nearest parent that provides one. No default: a wrong zone looks like a right time, a
 * missing provider is an error.
 */
export const TIME_DISPLAY = new InjectionToken<TimeDisplay>('TIME_DISPLAY');
