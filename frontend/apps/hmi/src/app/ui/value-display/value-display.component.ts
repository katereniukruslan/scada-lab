import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import { VALUE_DISPLAY_TEXTS } from './value-display.texts';

export type ValueState = 'reliable' | 'questionable' | 'unreliable';

const MARKS: Record<ValueState, string | null> = {
    reliable: null,
    questionable: VALUE_DISPLAY_TEXTS.questionable,
    unreliable: VALUE_DISPLAY_TEXTS.unreliable,
};

@Component({
    selector: 'hmi-value-display',
    imports: [DecimalPipe],
    templateUrl: './value-display.template.html',
    styleUrl: './value-display.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ValueDisplay {
    protected readonly texts = VALUE_DISPLAY_TEXTS;

    public readonly value = input.required<number | null>();
    public readonly unit = input.required<string>();
    public readonly state = input.required<ValueState>();
    /** Digits as in Angular's DecimalPipe. */
    public readonly digits = input('1.0-2');

    protected readonly mark = computed(() => MARKS[this.state()]);
}
