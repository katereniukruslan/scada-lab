import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

/**
 * How much a status deviates from normal. A view type of ui: it knows no domain (ADR-0014); the caller maps its own
 * state to it. Not an alarm priority: those come with ISA-18.2 at stage 4.
 */
export type StatusLevel = 'normal' | 'warning' | 'critical';

/**
 * One line of status in words, with a level. Calm when normal: colour only for a deviation and never alone, the text
 * says it (ISA-101, ADR-0016). `announce` makes it a live region: only for a status whose text changes with a change
 * of state, never for one that changes on a timer (ADR-0016).
 */
@Component({
  selector: 'hmi-status-text',
  template: `<span class="status" [class]="level()" [attr.role]="announce() ? 'status' : null">{{ text() }}</span>`,
  styles: `
    .status {
      color: var(--hmi-color-text-secondary);
    }
    .warning {
      color: var(--hmi-color-questionable);
    }
    .critical {
      color: var(--hmi-color-unreliable);
      font: var(--hmi-font-label);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusText {
  public readonly text = input.required<string>();
  public readonly level = input.required<StatusLevel>();
  public readonly announce = input(false, { transform: booleanAttribute });
}
