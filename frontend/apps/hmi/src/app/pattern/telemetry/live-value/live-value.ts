import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { TagValue } from '../../../domain/telemetry';
import { ValueDisplay } from '../../../ui';
import { toValueState } from './value-state';

/** One tag as the operator sees it: value, unit and how far to trust it. The screen picks the tag and passes it in. */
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
