import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { lastKnownValue, type TagValue } from '../../../domain/telemetry';
import { ValueDisplay } from '../../../ui';
import { VALUE_STATES } from '../value-state';

@Component({
    selector: 'hmi-tag-value-display',
    imports: [ValueDisplay],
    template: `<hmi-value-display [value]="value()" [unit]="tag().unit" [state]="state()" [digits]="digits()" />`,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagValueDisplay {
    public readonly tag = input.required<TagValue>();
    /** Digits as in Angular's DecimalPipe. */
    public readonly digits = input('1.0-2');

    protected readonly value = computed(() => lastKnownValue(this.tag()));
    protected readonly state = computed(() => VALUE_STATES[this.tag().quality]);
}
