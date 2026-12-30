import { Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { ConnectionStore } from '../../../core/channels';
import { CurrentScreen, PLANT_NAME, PRODUCT_NAME } from '../../../core/navigation';
import { AlarmsStore } from '../../../domain/alarms';
import { AlarmCounts } from '../alarm-counts/alarm-counts.component';
import { Clock } from '../clock/clock.component';
import { ConnectionBanner } from '../connection-banner/connection-banner.component';
import { ConnectionStatus } from '../connection-status/connection-status.component';
import { LoginStatus } from '../login-status/login-status.component';
import { MAIN_TEXTS } from '../main.texts';
import { ScreenMenu } from '../screen-menu/screen-menu.component';
import { ScreenTitle } from '../screen-title/screen-title.component';
import { ThemeSwitch } from '../theme-switch/theme-switch.component';

@Component({
    selector: 'hmi-shell',
    imports: [
        RouterOutlet,
        AlarmCounts,
        Clock,
        ConnectionBanner,
        ConnectionStatus,
        LoginStatus,
        ScreenMenu,
        ScreenTitle,
        ThemeSwitch,
    ],
    templateUrl: './shell.template.html',
    styleUrl: './shell.style.css',
})
export class Shell {
    protected readonly screen = inject(CurrentScreen).info;
    protected readonly connection = inject(ConnectionStore);
    protected readonly alarms = inject(AlarmsStore);

    protected readonly texts = MAIN_TEXTS;
    protected readonly product = PRODUCT_NAME;
    protected readonly plant = PLANT_NAME;
}
