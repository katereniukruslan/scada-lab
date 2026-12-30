import { makeEnvironmentProviders, type EnvironmentProviders } from '@angular/core';

import { provideAppearance, type AppearanceOptions } from './core/theme';
import { workstationTimeFormat } from './core/time';
import { TIME_FORMAT, type TimeFormat } from './ui';

const timeFormat: TimeFormat = workstationTimeFormat;

export function provideDisplay(appearance: AppearanceOptions): EnvironmentProviders {
    return makeEnvironmentProviders([provideAppearance(appearance), { provide: TIME_FORMAT, useValue: timeFormat }]);
}
