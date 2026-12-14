import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { IxContentHeader } from '@scadalab/ui-kit';

/**
 * The title of a screen and one line about it (ADR-0023). A narrow wrapper (ADR-0022, option 3): features cannot use
 * the kit, and a screen needs only these two texts; back buttons and actions come when a screen needs them.
 */
@Component({
  selector: 'hmi-page-header',
  imports: [IxContentHeader],
  template: `<ix-content-header [headerTitle]="heading()" [headerSubtitle]="description()" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PageHeader {
  public readonly heading = input.required<string>();
  public readonly description = input.required<string>();
}
