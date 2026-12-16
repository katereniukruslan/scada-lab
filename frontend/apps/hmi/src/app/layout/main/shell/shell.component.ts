import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';

import { ConnectionStore } from '../../../core/channels';
import { CurrentScreen, PRODUCT_NAME, screenMenu, type ScreenCategory } from '../../../core/navigation';
import {
    IxApplication,
    IxApplicationHeader,
    IxContent,
    IxMenu,
    IxMenuCategory,
    IxMenuItem,
    type HmiIcon,
} from '../../../ui';
import { ConnectionStatus } from '../connection-status/connection-status.component';
import { MAIN_TEXTS } from '../main.texts';
import { ScreenTitle } from '../screen-title/screen-title.component';
import { UtcClock } from '../utc-clock/utc-clock.component';

const CATEGORY_ICONS: Record<ScreenCategory, HmiIcon> = {
    Operations: 'operations',
    Diagnostics: 'diagnostics',
    Lab: 'lab',
    System: 'system',
};

@Component({
    selector: 'hmi-shell',
    imports: [
        RouterLink,
        RouterLinkActive,
        RouterOutlet,
        ConnectionStatus,
        ScreenTitle,
        UtcClock,
        IxApplication,
        IxApplicationHeader,
        IxContent,
        IxMenu,
        IxMenuCategory,
        IxMenuItem,
    ],
    templateUrl: './shell.template.html',
    styleUrl: './shell.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
    protected readonly screen = inject(CurrentScreen).info;
    protected readonly connectionState = inject(ConnectionStore).state;

    protected readonly menu = screenMenu(inject(Router).config);

    protected readonly icons = CATEGORY_ICONS;
    protected readonly texts = MAIN_TEXTS;
    protected readonly product = PRODUCT_NAME;
}
