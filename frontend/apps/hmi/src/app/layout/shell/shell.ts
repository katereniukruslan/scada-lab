import { ChangeDetectionStrategy, Component } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IxApplication, IxApplicationHeader, IxContent, IxMenu, IxMenuCategory, IxMenuItem } from '@scadalab/ui-kit';
import { UtcClock } from '../utc-clock/utc-clock';

/**
 * The application shell, visible on every screen (ADR-0014: layout), on the iX application frame (ADR-0022):
 * header (product, plant, UTC clock), navigation menu by category, content (ADR-0023).
 * The theme is set by provideUiKit() (ADR-0022). A menu item appears together with its screen, never before.
 * iX menu items have no router integration, so routerLink and routerLinkActive drive them.
 * Next in the header: the connection indicator (SignalR); alarms come with stage 1.
 */
@Component({
  selector: 'hmi-shell',
  imports: [
    IxApplication,
    IxApplicationHeader,
    IxContent,
    IxMenu,
    IxMenuCategory,
    IxMenuItem,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    UtcClock,
  ],
  templateUrl: './shell.html',
  // A custom element is inline by default; the line box under ix-application makes the page taller than the window.
  styles: ':host { display: block; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {}
