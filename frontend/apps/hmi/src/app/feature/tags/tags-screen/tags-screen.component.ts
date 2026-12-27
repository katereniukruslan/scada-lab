import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TelemetryStore } from '../../../domain/telemetry';
import { QUALITY_REASON_TEXTS, TagValueDisplay, telemetryStatus } from '../../../pattern/telemetry';
import { EmptyState, ScreenFrame, Timestamp } from '../../../ui';
import { TAGS_TEXTS } from '../tags.texts';

@Component({
    selector: 'hmi-tags-screen',
    imports: [EmptyState, RouterLink, TagValueDisplay, ScreenFrame, Timestamp],
    templateUrl: './tags-screen.template.html',
    styleUrl: './tags-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsScreen {
    protected readonly store = inject(TelemetryStore);

    protected readonly texts = TAGS_TEXTS;
    protected readonly reasons = QUALITY_REASON_TEXTS;

    protected readonly status = telemetryStatus();
}
