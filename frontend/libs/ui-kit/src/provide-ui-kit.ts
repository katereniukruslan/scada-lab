import { DOCUMENT } from '@angular/common';
import {
    inject,
    makeEnvironmentProviders,
    provideEnvironmentInitializer,
    type EnvironmentProviders,
} from '@angular/core';

import { addIcons } from '@siemens/ix-icons';

import { HMI_ICONS } from './icons';

/**
 * The kit's theme and icons for the whole document. iX reads the theme from attributes on `<html>`
 * (`data-ix-theme`, `data-ix-color-schema`), and so do our `--hmi-*` tokens. The light `community` scheme only:
 * `ui-kit.css` loads its CSS alone, as a second scheme would cost the initial bundle about 48 kB (ADR-0022). Compact
 * density: smaller sizing and type tokens, so more rows fit on a screen; it ships in the same CSS.
 */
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
