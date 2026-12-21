import { DOCUMENT } from '@angular/common';
import {
    inject,
    makeEnvironmentProviders,
    provideEnvironmentInitializer,
    type EnvironmentProviders,
} from '@angular/core';

import { HMI_THEME_OPTIONS, ThemeSetting, type HmiThemeOptions } from './theme';

/** Density profiles of tokens.rs (`Density`); tokens per profile in src/styles/tokens/density.css. */
export const HMI_DENSITIES = ['compact', 'standard', 'comfortable'] as const;
export type HmiDensity = (typeof HMI_DENSITIES)[number];

/** Decisions of the application about the look; the values of the tokens live in src/styles/tokens/ only. */
export interface DisplayOptions {
    readonly density: HmiDensity;
    readonly theme: HmiThemeOptions;
}

/**
 * Sets up the look of the HMI: the density profile and how the theme is chosen.
 *
 * Design: composition root — the application picks the profiles once, widgets never do (COMPOSITION_RULES CR-008).
 * The options choose among profiles defined in CSS; they never carry token values, so a colour has one source.
 */
export function provideDisplay(options: DisplayOptions): EnvironmentProviders {
    return makeEnvironmentProviders([
        { provide: HMI_THEME_OPTIONS, useValue: options.theme },
        provideEnvironmentInitializer(() => {
            inject(DOCUMENT).documentElement.dataset['hmiDensity'] = options.density;
            inject(ThemeSetting).restore();
        }),
    ]);
}
