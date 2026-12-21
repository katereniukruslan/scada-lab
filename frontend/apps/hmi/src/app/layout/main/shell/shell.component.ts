import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ConnectionStore } from '../../../core/channels';
import { CurrentScreen, PRODUCT_NAME, screenMenu } from '../../../core/navigation';
import { HMI_THEMES, ThemeSetting, type HmiTheme } from '../../../core/theme';
import { ConnectionStatus } from '../connection-status/connection-status.component';
import { MAIN_TEXTS } from '../main.texts';
import { ScreenTitle } from '../screen-title/screen-title.component';
import { UtcClock } from '../utc-clock/utc-clock.component';

/**
 * The application frame in egui's panel layout: top panel, side panel, central panel.
 *
 * Design: headless behaviour, own look — keyboard and ARIA come from Angular Aria (accordion for the menu categories,
 * toolbar for the view options); every pixel is ours, on --hmi-* tokens.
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
        Toolbar,
        ToolbarWidget,
        ConnectionStatus,
        ScreenTitle,
        UtcClock,
    ],
    templateUrl: './shell.template.html',
    styleUrl: './shell.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
    private readonly themeSetting = inject(ThemeSetting);

    protected readonly screen = inject(CurrentScreen).info;
    protected readonly connectionState = inject(ConnectionStore).state;
    protected readonly theme = this.themeSetting.current;
    protected readonly canSwitchTheme = this.themeSetting.userCanSwitch;

    protected readonly menu = screenMenu(inject(Router).config);

    protected readonly themes = HMI_THEMES;
    protected readonly texts = MAIN_TEXTS;
    protected readonly product = PRODUCT_NAME;

    protected selectTheme(theme: HmiTheme): void {
        this.themeSetting.select(theme);
    }
}
