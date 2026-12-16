import { DOCUMENT } from '@angular/common';
import {
    inject,
    makeEnvironmentProviders,
    provideEnvironmentInitializer,
    type EnvironmentProviders,
} from '@angular/core';

import { addIcons } from '@siemens/ix-icons';

import { HMI_ICONS } from './icons.constants';

export function provideUiKit(): EnvironmentProviders {
    return makeEnvironmentProviders([
        provideEnvironmentInitializer(() => {
            const root = inject(DOCUMENT).documentElement;
            root.dataset['ixTheme'] = 'community';
            root.dataset['ixColorSchema'] = 'light';
            root.dataset['ixDensity'] = 'compact';
            addIcons(HMI_ICONS);
        }),
    ]);
}
