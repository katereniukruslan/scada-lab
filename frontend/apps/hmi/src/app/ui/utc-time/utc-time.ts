import { DatePipe } from '@angular/common';
import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * A time of day in UTC, the one time every value and event on screen is compared with (ADR-0023). One format for the
 * whole HMI. A missing time is "No data", never an empty cell or the epoch (CLAUDE.md, rule 2). `zone` adds the
 * "UTC" label where no column header says it.
 */
@Component({
  selector: 'hmi-utc-time',
  imports: [DatePipe],
  template: `
    @let current = time();
    @if (current === null) {
      <span class="no-data">No data</span>
    } @else {
      <time [attr.datetime]="current.toISOString()"
        >{{ current | date: 'HH:mm:ss' : 'UTC' }}{{ zone() ? ' UTC' : '' }}</time
      >
    }
  `,
  styles: ':host { white-space: nowrap; font-variant-numeric: tabular-nums; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtcTime {
  public readonly time = input.required<Date | null>();
  public readonly zone = input(false, { transform: booleanAttribute });
}
