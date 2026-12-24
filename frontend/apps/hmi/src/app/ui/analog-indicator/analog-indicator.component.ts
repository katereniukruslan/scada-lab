import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { ValueState } from '../value-display/value-display.component';

export interface IndicatorZone {
    readonly kind: 'below' | 'normal' | 'warning' | 'critical';
    readonly from: number;
    readonly to: number;
    /** The value has reached a zone of deviation. */
    readonly active?: boolean;
}

const TOP = 8;
const LENGTH = 160;

/** A vertical scale from 0 to `max` with a pointer. Hidden from screen readers: the number stands next to it as text. */
@Component({
    selector: 'hmi-analog-indicator',
    templateUrl: './analog-indicator.template.html',
    styleUrl: './analog-indicator.style.css',
    host: { 'aria-hidden': 'true', '[attr.data-state]': 'state()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AnalogIndicator {
    protected readonly top = TOP;
    protected readonly length = LENGTH;

    /** `null` draws no pointer: missing data is not 0. */
    public readonly value = input.required<number | null>();
    public readonly max = input.required<number>();
    public readonly state = input.required<ValueState>();
    public readonly zones = input<readonly IndicatorZone[]>([]);

    protected readonly pointer = computed(() => {
        const value = this.value();

        return value === null ? null : `translateY(${String(this.place(value))}px)`;
    });

    /** The value does not fit: the pointer turns into an arrow up at the top. */
    protected readonly isAbove = computed(() => (this.value() ?? 0) > this.max());

    protected readonly bands = computed(() =>
        this.zones().map(({ kind, from, to, active = false }) => {
            const top = this.place(to);

            return {
                kind,
                active,
                transform: `translateY(${String(top)}px) scaleY(${String(this.place(from) - top)})`,
            };
        }),
    );

    private place(value: number): number {
        const share = Math.min(1, Math.max(0, value / this.max()));

        return TOP + LENGTH * (1 - share);
    }
}
