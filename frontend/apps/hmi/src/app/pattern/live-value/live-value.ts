import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { TagValue } from '@scadalab/domain/telemetry';
import { ValueDisplay } from '../../ui';
import { toValueState } from './value-state';

/**
 * One tag as the operator sees it: value, unit and how far to trust it.
 * Skeleton: it takes the tag as an input; reading it from the tag store by name comes with the store.
 */
@Component({
  selector: 'hmi-live-value',
  imports: [ValueDisplay],
  template: `<hmi-value-display [value]="tag().value" [unit]="tag().unit" [state]="state()" />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LiveValue {
  public readonly tag = input.required<TagValue>();

  protected readonly state = computed(() => toValueState(this.tag().quality));
}
