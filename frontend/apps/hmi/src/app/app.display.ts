import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { provideAppearance, type AppearanceOptions } from './core/theme';
import { utcTime, workstationTime } from './core/time';
import { TIME_DISPLAY, type TimeDisplay } from './ui';

export interface DisplayOptions extends AppearanceOptions {
    /** The zone of every time on screen; the server knows only UTC (ADR-0023). */
    readonly time: 'local' | 'utc';
}

/** How the application looks. Here, not in core/: it brings the implementations of core/ to the contracts of ui/. */
export function provideDisplay({ time, ...appearance }: DisplayOptions): EnvironmentProviders {
    return makeEnvironmentProviders([
        provideAppearance(appearance),
        { provide: TIME_DISPLAY, useFactory: (): TimeDisplay => (time === 'utc' ? utcTime() : workstationTime()) },
    ]);
}
