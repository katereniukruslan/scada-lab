import { DOCUMENT } from '@angular/common';
import {
    inject,
    makeEnvironmentProviders,
    provideEnvironmentInitializer,
    type EnvironmentProviders,
} from '@angular/core';

import { HMI_THEME_OPTIONS, ThemeSetting, type HmiThemeOptions } from './theme';

export const HMI_DENSITIES = ['compact', 'standard', 'comfortable'] as const;
export type HmiDensity = (typeof HMI_DENSITIES)[number];

export const HMI_FONTS = ['plex', 'plex-mono'] as const;
export type HmiFont = (typeof HMI_FONTS)[number];

export interface AppearanceOptions {
    readonly density: HmiDensity;
    readonly font: HmiFont;
    readonly theme: HmiThemeOptions;
}

export function provideAppearance(options: AppearanceOptions): EnvironmentProviders {
    return makeEnvironmentProviders([
        { provide: HMI_THEME_OPTIONS, useValue: options.theme },
        provideEnvironmentInitializer(() => {
            const root = inject(DOCUMENT).documentElement;

            root.dataset['hmiDensity'] = options.density;
            root.dataset['hmiFont'] = options.font;
            inject(ThemeSetting).restore();
        }),
    ]);
}
