import { DOCUMENT } from '@angular/common';
import { inject, Injectable, InjectionToken, signal } from '@angular/core';

export const HMI_THEMES = ['light', 'dark'] as const;
export type HmiTheme = (typeof HMI_THEMES)[number];

/** How the application lets the theme be chosen; set once in `provideDisplay`. */
export interface HmiThemeOptions {
    /** The theme when the browser has none stored, or when the user cannot switch. */
    readonly initial: HmiTheme;
    /** `false`: one fixed theme (a control room wall); the stored choice is ignored and the switch is hidden. */
    readonly userCanSwitch: boolean;
}

/** Defaults when `provideDisplay` is not called (unit tests): light (HMI_DESIGN_SPEC), switchable. */
export const HMI_THEME_OPTIONS = new InjectionToken<HmiThemeOptions>('HMI_THEME_OPTIONS', {
    factory: () => ({ initial: 'light', userCanSwitch: true }),
});

const STORAGE_KEY = 'hmi.theme';

function isTheme(value: string | null): value is HmiTheme {
    return HMI_THEMES.some((theme) => theme === value);
}

/**
 * The colour theme of the HMI: `data-hmi-theme` on `<html>`, kept in localStorage per browser when the user may
 * switch it.
 *
 * Design: single source of truth — the attribute on `<html>` is written only here, the CSS reads only the attribute.
 */
@Injectable({ providedIn: 'root' })
export class ThemeSetting {
    private readonly document = inject(DOCUMENT);
    private readonly storage = this.document.defaultView?.localStorage ?? null;
    private readonly options = inject(HMI_THEME_OPTIONS);

    private readonly theme = signal<HmiTheme>(this.options.initial);

    public readonly current = this.theme.asReadonly();
    public readonly userCanSwitch = this.options.userCanSwitch;

    /** Applies the stored theme when the user may switch, otherwise (or when none is stored) the initial one. */
    public restore(): void {
        const stored = this.userCanSwitch ? (this.storage?.getItem(STORAGE_KEY) ?? null) : null;
        this.apply(isTheme(stored) ? stored : this.options.initial);
    }

    /**
     * Switches the theme and remembers it in this browser.
     *
     * Precondition: `userCanSwitch` — a fixed theme is a decision of the application, not of a button.
     */
    public select(theme: HmiTheme): void {
        if (!this.userCanSwitch) {
            throw new Error('The theme is fixed by provideDisplay({ theme: { userCanSwitch: false } }).');
        }
        this.apply(theme);
        this.storage?.setItem(STORAGE_KEY, theme);
    }

    private apply(theme: HmiTheme): void {
        this.theme.set(theme);
        this.document.documentElement.dataset['hmiTheme'] = theme;
    }
}
