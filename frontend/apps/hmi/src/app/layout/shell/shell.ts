import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { IxApplication, IxApplicationHeader, IxContent, IxMenu, IxMenuCategory, IxMenuItem } from '@scadalab/ui-kit';
import { ScadaLink } from '../../core/scada-link';
import { CurrentScreen, PRODUCT_NAME } from '../../core/screen';
import { ScadaLinkStatus } from './header/scada-link-status/scada-link-status';
import { UtcClock } from './header/utc-clock/utc-clock';
import { ScreenTitle } from './screen-title/screen-title';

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
  protected readonly link = inject(ScadaLink).state;
  protected readonly screen = inject(CurrentScreen).info;

  protected readonly product = PRODUCT_NAME;
}
