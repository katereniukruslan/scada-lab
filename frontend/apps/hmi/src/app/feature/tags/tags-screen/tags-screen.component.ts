import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { TagStore } from '../../../domain/telemetry';
import { LiveValue, qualityReasonText, TelemetryFrame } from '../../../pattern/telemetry';
import { EmptyState, UtcTime } from '../../../ui';
import { TAGS_TEXTS } from '../tags.texts';

@Component({
    selector: 'hmi-tags-screen',
    imports: [EmptyState, LiveValue, TelemetryFrame, UtcTime],
    templateUrl: './tags-screen.template.html',
    styleUrl: './tags-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsScreen {
    protected readonly store = inject(TagStore);

    protected readonly texts = TAGS_TEXTS;
    protected readonly reasonText = qualityReasonText;
}
