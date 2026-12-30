import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { provideAppearance, type AppearanceOptions } from './core/theme';
import { utcTime, workstationTime } from './core/time';
import { TIME_FORMAT, type TimeFormat } from './ui';

export interface DisplayOptions extends AppearanceOptions {
    readonly time: 'local' | 'utc';
}

export function provideDisplay({ time, ...appearance }: DisplayOptions): EnvironmentProviders {
    return makeEnvironmentProviders([
        provideAppearance(appearance),
        { provide: TIME_FORMAT, useFactory: (): TimeFormat => (time === 'utc' ? utcTime() : workstationTime()) },
    ]);
}
