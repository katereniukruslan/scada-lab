import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { ScadaLinkState } from '../../../../core/scada-link';
import { StatusText, type StatusLevel } from '../../../../ui';

const SHOWN: Record<ScadaLinkState, { text: string; level: StatusLevel }> = {
  connecting: { text: 'Connecting…', level: 'normal' },
  connected: { text: 'Live', level: 'normal' },
  reconnecting: { text: 'Reconnecting…', level: 'warning' },
  disconnected: { text: 'No connection', level: 'critical' },
};

/**
 * The browser's link to the SCADA, in the shell header on every screen (ADR-0023). Not a device's link: that is the
 * quality of its tags. This part only says what a SCADA link state means to the operator; ui/status-text shows it.
 * It announces: its text changes only when the state does (ADR-0016). Nothing while no screen needs a live link.
 */
@Component({
  selector: 'hmi-scada-link-status',
  imports: [StatusText],
  template: `
    @let current = shown();
    @if (current !== null) {
      <hmi-status-text [text]="current.text" [level]="current.level" announce />
    }
  `,
  styles: ':host { white-space: nowrap; }',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScadaLinkStatus {
  public readonly state = input.required<ScadaLinkState | null>();
  protected readonly shown = computed(() => {
    const state = this.state();
    return state === null ? null : SHOWN[state];
  });
}
