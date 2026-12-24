import { ChangeDetectionStrategy, Component, inject } from '@angular/core';

import { TelemetryStore } from '../../../domain/telemetry';
import { QUALITY_REASON_TEXTS, TagValueDisplay, telemetryStatus } from '../../../pattern/telemetry';
import { EmptyState, ScreenFrame } from '../../../ui';
import { TAGS_TEXTS } from '../tags.texts';
import { UtcTime } from '../utc-time/utc-time.component';

@Component({
    selector: 'hmi-tags-screen',
    imports: [EmptyState, TagValueDisplay, ScreenFrame, UtcTime],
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
