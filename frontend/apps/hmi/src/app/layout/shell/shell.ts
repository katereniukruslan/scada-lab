import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IxApplication, IxApplicationHeader, IxContent, IxMenu, IxMenuCategory, IxMenuItem } from '@scadalab/ui-kit';
import { ScadaLink } from '../../core/scada-link';
import { CurrentScreen, PRODUCT_NAME } from '../../core/screen';
import { ScadaLinkStatus } from './header/scada-link-status/scada-link-status';
import { UtcClock } from './header/utc-clock/utc-clock';
import { ScreenTitle } from './screen-title/screen-title';

/**
 * The application shell, visible on every screen (ADR-0014: layout), on the iX application frame (ADR-0022):
 * header (product, plant, connection to the SCADA, UTC clock), navigation menu by category, content (ADR-0023).
 * Its parts live inside it (header/): this folder holds frames only, not their details. The kit's theme is wired in
 * app.config.ts (ADR-0022). A menu item appears together with its screen, never before.
 * iX menu items have no router integration, so routerLink and routerLinkActive drive them.
 * Next in the header: alarms, with stage 1.
 */
@Component({
  selector: 'hmi-shell',
  imports: [
    ScadaLinkStatus,
    IxApplication,
    IxApplicationHeader,
    IxContent,
    IxMenu,
    IxMenuCategory,
    IxMenuItem,
    RouterLink,
    RouterLinkActive,
    RouterOutlet,
    ScreenTitle,
    UtcClock,
  ],
  templateUrl: './shell.html',
  // A custom element is inline by default; the line box under ix-application makes the page taller than the window.
  styles: `
    :host {
      display: block;
    }
    .header-status {
      display: flex;
      align-items: center;
      gap: 1.5rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  /** The browser's link to the SCADA; reading it starts nothing: a screen that needs live data opens its hub. */
  protected readonly link = inject(ScadaLink).state;
  /** The screen the router shows: its title is rendered here once, not by each screen. */
  protected readonly screen = inject(CurrentScreen).info;
  protected readonly product = PRODUCT_NAME;
}
