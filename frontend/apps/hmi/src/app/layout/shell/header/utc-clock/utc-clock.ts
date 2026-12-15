import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { UtcTime } from '../../../../ui';

/**
 * The clock in the shell header (ADR-0023). This part only owns the timer; ui/utc-time shows the time, in the same
 * format as every time on screen. Not aria-live: a clock changes every second, and ADR-0016 keeps announcements for
 * changes of state.
 */
@Component({
  selector: 'hmi-utc-clock',
  imports: [UtcTime],
  template: `<hmi-utc-time [time]="now()" zone />`,
  // The header slot ends at the window edge; without the inset the label is clipped.
  styles: ':host { padding-inline-end: 1rem; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class UtcClock {
  protected readonly now = signal(new Date());

  public constructor() {
    const timer = setInterval(() => {
      this.now.set(new Date());
    }, 1000);

    inject(DestroyRef).onDestroy(() => {
      clearInterval(timer);
    });
  }
}
