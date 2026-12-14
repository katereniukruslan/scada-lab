import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';

/**
 * The time every value and event on screen is compared with: UTC, labelled, in the header (ADR-0023).
 * Not aria-live: a clock changes every second, and ADR-0016 keeps announcements for changes of state.
 */
@Component({
  selector: 'hmi-utc-clock',
  imports: [DatePipe],
  template: `<time [attr.datetime]="now().toISOString()">{{ now() | date: 'HH:mm:ss' : 'UTC' }} UTC</time>`,
  // The header slot ends at the window edge; without the inset the label is clipped.
  styles: ':host { padding-inline-end: 1rem; white-space: nowrap; font-variant-numeric: tabular-nums; }',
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
