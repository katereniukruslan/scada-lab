import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { provideAppearance, type AppearanceOptions } from './core/theme';
import { utcTime, workstationTime } from './core/time';
import { TIME_DISPLAY, type TimeDisplay } from './ui';

export interface DisplayOptions extends AppearanceOptions {
    readonly time: 'local' | 'utc';
}

export function provideDisplay({ time, ...appearance }: DisplayOptions): EnvironmentProviders {
    return makeEnvironmentProviders([
        provideAppearance(appearance),
        { provide: TIME_DISPLAY, useFactory: (): TimeDisplay => (time === 'utc' ? utcTime() : workstationTime()) },
    ]);
}
