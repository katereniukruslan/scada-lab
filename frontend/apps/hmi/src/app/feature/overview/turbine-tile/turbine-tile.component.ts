import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { LoadState } from '../../../core/loadable';
import { lastKnownValue, type TagValue } from '../../../domain/telemetry';
import {
    QUALITY_REASON_SHORT_TEXTS,
    QUALITY_REASON_TEXTS,
    TagValueDisplay,
    VALUE_STATES,
} from '../../../pattern/telemetry';
import { OVER_POWER_TEXTS } from '../../../pattern/turbine-power';
import { AnalogIndicator, MessageText, type DeviationLevel, type IndicatorZone } from '../../../ui';
import { OVERVIEW_TEXTS } from '../overview.texts';

@Component({
    selector: 'hmi-turbine-tile',
    imports: [AnalogIndicator, MessageText, TagValueDisplay],
    templateUrl: './turbine-tile.template.html',
    styleUrl: './turbine-tile.style.css',
    host: { '[class]': 'deviation()?.level' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TurbineTile {
    protected readonly texts = OVERVIEW_TEXTS;

    public readonly device = input.required<string>();
    public readonly scaleTopKw = input.required<number>();
    public readonly power = input.required<TagValue | null>();
    public readonly windSpeed = input.required<TagValue | null>();
    public readonly zones = input<readonly IndicatorZone[]>([]);
    public readonly overPower = input<DeviationLevel | null>(null);
    /** Where the tags are: says why a value is not there. */
    public readonly telemetry = input.required<LoadState>();

    protected readonly valueStates = VALUE_STATES;

    protected readonly pointer = computed(() => {
        const power = this.power();

        return power === null ? null : lastKnownValue(power);
    });

    private readonly qualityLevel = computed<DeviationLevel | null>(() => {
        switch (this.power()?.quality) {
            case 'Uncertain':
                return 'warning';
            case 'Bad':
                return 'critical';
            case 'Good':
            case undefined:
                return null;
        }
    });

    /** Quality first: an unreliable power says nothing about the turbine. Short texts, the full one is in the title. */
    protected readonly deviation = computed(() => {
        const quality = this.qualityLevel();
        const reason = this.power()?.reason ?? 'None';

        if (quality !== null) {
            return { level: quality, text: QUALITY_REASON_SHORT_TEXTS[reason], title: QUALITY_REASON_TEXTS[reason] };
        }
        const over = this.overPower();

        return over === null
            ? null
            : { level: over, text: OVER_POWER_TEXTS[over].short, title: OVER_POWER_TEXTS[over].full };
    });
}
