import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { screenLink, TREND_PARAMS } from '../../../core/navigation';
import { TelemetryStore } from '../../../domain/telemetry';
import { QUALITY_REASON_TEXTS, TagValueDisplay, telemetryStatus } from '../../../pattern/telemetry';
import { EmptyState, ScreenFrame, TIME_DISPLAY, Timestamp } from '../../../ui';
import { TAGS_TEXTS } from '../tags.texts';

@Component({
    selector: 'hmi-tags-screen',
    imports: [EmptyState, RouterLink, TagValueDisplay, ScreenFrame, Timestamp],
    templateUrl: './tags-screen.template.html',
    styleUrl: './tags-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsScreen {
    private readonly display = inject(TIME_DISPLAY);
    protected readonly store = inject(TelemetryStore);

    protected readonly texts = TAGS_TEXTS;
    protected readonly reasons = QUALITY_REASON_TEXTS;
    protected readonly trendsLink = screenLink('trends');

    protected readonly status = telemetryStatus();

    /** Asked again with every update: a screen left open sees the clocks change. */
    protected zone(): string {
        return this.display.zoneName(new Date());
    }

    protected trendParams(tag: string): Record<string, string> {
        return { [TREND_PARAMS.tag]: tag };
    }
}
