import { Component, computed, input } from '@angular/core';

import type { LoadState } from '../../../core/loadable';
import { TagValue } from '../../../domain/telemetry';
import {
    QUALITY_REASON_SHORT_TEXTS,
    QUALITY_REASON_TEXTS,
    TagValueDisplay,
    VALUE_STATES,
} from '../../../pattern/telemetry';
import { OVER_POWER_TEXTS } from '../../../pattern/turbine-power';
import { AnalogIndicator, NoticeText, type DeviationLevel } from '../../../ui';
import type { OverviewTurbine } from '../overview-feeders';
import { OVERVIEW_TEXTS } from '../overview.texts';

@Component({
    selector: 'hmi-turbine-tile',
    imports: [AnalogIndicator, NoticeText, TagValueDisplay],
    templateUrl: './turbine-tile.template.html',
    styleUrl: './turbine-tile.style.css',
    host: { class: 'hmi-card', '[class]': 'deviation()?.level' },
})
export class TurbineTile {
    protected readonly texts = OVERVIEW_TEXTS;

    public readonly turbine = input.required<OverviewTurbine>();
    public readonly telemetry = input.required<LoadState>();

    protected readonly valueStates = VALUE_STATES;

    protected readonly pointer = computed(() => {
        const { power } = this.turbine();

        return power === null ? null : TagValue.lastKnown(power);
    });

    private readonly qualityLevel = computed<DeviationLevel | null>(() => {
        switch (this.turbine().power?.quality) {
            case 'Uncertain':
                return 'warning';
            case 'Bad':
                return 'critical';
            case 'Good':
            case undefined:
                return null;
        }
    });

    protected readonly deviation = computed(() => {
        const quality = this.qualityLevel();
        const { power, overPower } = this.turbine();
        const reason = power?.reason ?? 'None';

        if (quality !== null) {
            return { level: quality, text: QUALITY_REASON_SHORT_TEXTS[reason], title: QUALITY_REASON_TEXTS[reason] };
        }

        return overPower === null
            ? null
            : { level: overPower, text: OVER_POWER_TEXTS[overPower].short, title: OVER_POWER_TEXTS[overPower].full };
    });
}
