import { Component, inject } from '@angular/core';

import { ThemeSetting } from '../../../core/theme';
import { MAIN_TEXTS } from '../main.texts';

@Component({
    selector: 'hmi-theme-switch',
    templateUrl: './theme-switch.template.html',
    styleUrl: './theme-switch.style.css',
})
export class ThemeSwitch {
    private readonly setting = inject(ThemeSetting);

    protected readonly texts = MAIN_TEXTS.otherTheme;
    protected readonly current = this.setting.current;
    protected readonly canSwitch = this.setting.userCanSwitch;

    protected toggle(): void {
        this.setting.toggle();
    }
}
