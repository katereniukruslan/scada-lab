import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { TagValue } from '../../../domain/telemetry';
import { LiveValue, qualityReasonText } from '../../../pattern/telemetry';
import { StatusText, type StatusLevel } from '../../../ui';
import { OVERVIEW_TEXTS } from '../overview.texts';

@Component({
    selector: 'hmi-turbine-tile',
    imports: [LiveValue, StatusText],
    templateUrl: './turbine-tile.template.html',
    styleUrl: './turbine-tile.style.css',
    host: { '[class]': 'level()' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TurbineTile {
    protected readonly texts = OVERVIEW_TEXTS;

    public readonly device = input.required<string>();
    public readonly power = input.required<TagValue | null>();

    protected readonly reasonText = qualityReasonText;

    protected readonly level = computed<StatusLevel | null>(() => {
        const tag = this.power();

        if (tag === null) {
            return null;
        }

        switch (tag.quality) {
            case 'Good':
                return null;
            case 'Uncertain':
                return 'warning';
            case 'Bad':
                return 'critical';
        }
    });
}
