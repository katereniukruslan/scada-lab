import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { TagStore } from '../../../domain/telemetry';
import { LiveValue, qualityReasonText, TELEMETRY_TEXTS } from '../../../pattern/telemetry';
import { EmptyState, ErrorMessage, Loading, StatusText, Table, UtcTime } from '../../../ui';
import { TAGS_TEXTS } from '../tags.texts';

@Component({
    selector: 'hmi-tags-screen',
    imports: [Loading, ErrorMessage, EmptyState, StatusText, LiveValue, Table, UtcTime],
    templateUrl: './tags-screen.template.html',
    styleUrl: './tags-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsScreen {
    protected readonly store = inject(TagStore);

    protected readonly texts = TAGS_TEXTS;
    protected readonly telemetryTexts = TELEMETRY_TEXTS;
    protected readonly reasonText = qualityReasonText;
}
