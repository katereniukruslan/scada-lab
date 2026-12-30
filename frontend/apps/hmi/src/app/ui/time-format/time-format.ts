import { InjectionToken } from '@angular/core';

export type TimeStyle = 'time' | 'short' | 'dateTime' | 'day' | 'full';

export interface TimeFormat {
    readonly format: (time: Date, style: TimeStyle) => string;
    readonly zoneName: (time?: Date) => string;
    readonly offsetMs: (time: Date) => number;
}

export const TIME_FORMAT = new InjectionToken<TimeFormat>('TIME_FORMAT');
