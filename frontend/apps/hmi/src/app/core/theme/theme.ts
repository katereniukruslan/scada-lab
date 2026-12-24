import { DOCUMENT } from '@angular/common';
import { inject, Injectable, InjectionToken, signal } from '@angular/core';

import { BrowserStorage } from '../browser';

export const HMI_THEMES = ['light', 'dark'] as const;
export type HmiTheme = (typeof HMI_THEMES)[number];

export interface HmiThemeOptions {
    readonly initial: HmiTheme;
    readonly userCanSwitch: boolean;
}

export const HMI_THEME_OPTIONS = new InjectionToken<HmiThemeOptions>('HMI_THEME_OPTIONS', {
    factory: () => ({ initial: 'light', userCanSwitch: true }),
});

const STORAGE_KEY = 'hmi.theme';

function isTheme(value: string | null): value is HmiTheme {
    return HMI_THEMES.some((theme) => theme === value);
}

@Injectable({ providedIn: 'root' })
export class ThemeSetting {
    private readonly document = inject(DOCUMENT);
    private readonly storage = inject(BrowserStorage);
    private readonly options = inject(HMI_THEME_OPTIONS);

    private readonly theme = signal<HmiTheme>(this.options.initial);

    public readonly current = this.theme.asReadonly();
    public readonly userCanSwitch = this.options.userCanSwitch;

    public restore(): void {
        const stored = this.userCanSwitch ? this.storage.read(STORAGE_KEY) : null;
        this.apply(isTheme(stored) ? stored : this.options.initial);
    }

    public toggle(): void {
        this.select(this.theme() === 'dark' ? 'light' : 'dark');
    }

    private select(theme: HmiTheme): void {
        if (!this.userCanSwitch) {
            throw new Error('The theme is fixed by provideDisplay({ theme: { userCanSwitch: false } }).');
        }
        this.apply(theme);
        this.storage.write(STORAGE_KEY, theme);
    }

    private apply(theme: HmiTheme): void {
        this.theme.set(theme);
        this.document.documentElement.dataset['hmiTheme'] = theme;
    }
}
