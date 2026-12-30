import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ConnectionStore } from '../../../core/channels';
import { CurrentScreen, PLANT_NAME, PRODUCT_NAME, screenMenu } from '../../../core/navigation';
import { ThemeSetting } from '../../../core/theme';
import { SessionStore } from '../../../domain/access';
import { AlarmsStore } from '../../../domain/alarms';
import { AlarmCounts } from '../alarm-counts/alarm-counts.component';
import { Clock } from '../clock/clock.component';
import { ConnectionBanner } from '../connection-banner/connection-banner.component';
import { ConnectionStatus } from '../connection-status/connection-status.component';
import { LoginStatus } from '../login-status/login-status.component';
import { MAIN_TEXTS } from '../main.texts';
import { ScreenTitle } from '../screen-title/screen-title.component';

/**
 * The application frame in egui's panel layout: top panel, side panel, central panel.
 *
 * Design: headless behaviour, own look — keyboard and ARIA come from Angular Aria (accordion for the menu
 * categories); every pixel is ours, on --hmi-* tokens.
 */
@Component({
    selector: 'hmi-shell',
    imports: [
        RouterLink,
        RouterLinkActive,
        RouterOutlet,
        AccordionContent,
        AccordionGroup,
        AccordionPanel,
        AccordionTrigger,
        AlarmCounts,
        Clock,
        ConnectionBanner,
        ConnectionStatus,
        ScreenTitle,
        LoginStatus,
    ],
    templateUrl: './shell.template.html',
    styleUrl: './shell.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
    private readonly themeSetting = inject(ThemeSetting);

    protected readonly screen = inject(CurrentScreen).info;
    protected readonly connection = inject(ConnectionStore);
    protected readonly alarms = inject(AlarmsStore);
    protected readonly theme = this.themeSetting.current;
    protected readonly canSwitchTheme = this.themeSetting.userCanSwitch;

    protected readonly menu = screenMenu(inject(Router).config);

    protected readonly texts = MAIN_TEXTS;
    protected readonly product = PRODUCT_NAME;
    protected readonly plant = PLANT_NAME;

    public constructor() {
        // The server closes the connections of the session before: a planned end is not a lost link.
        inject(SessionStore)
            .loggedIn.pipe(takeUntilDestroyed())
            .subscribe(() => {
                this.connection.reconnect();
            });
    }

    protected toggleTheme(): void {
        this.themeSetting.toggle();
    }
}
