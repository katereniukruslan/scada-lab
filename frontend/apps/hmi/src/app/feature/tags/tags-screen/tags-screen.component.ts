import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { lastKnownOr, mapLoadable } from '../../../core/loadable';
import { screenLink, TREND_PARAMS } from '../../../core/navigation';
import { TelemetryStore } from '../../../domain/telemetry';
import { Loaded } from '../../../pattern/loadable';
import { ScreenFrame } from '../../../pattern/screen-frame';
import { QUALITY_REASON_TEXTS, TagValueDisplay, telemetryMessage } from '../../../pattern/telemetry';
import { injectZoneName, Timestamp } from '../../../ui';
import { TAGS_TEXTS } from '../tags.texts';

@Component({
    selector: 'hmi-tags-screen',
    imports: [Loaded, RouterLink, TagValueDisplay, ScreenFrame, Timestamp],
    templateUrl: './tags-screen.template.html',
    styleUrl: './tags-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TagsScreen {
    protected readonly store = inject(TelemetryStore);

    protected readonly zone = injectZoneName();
    protected readonly texts = TAGS_TEXTS;
    protected readonly reasons = QUALITY_REASON_TEXTS;
    protected readonly trendsLink = screenLink('trends');

    protected readonly message = computed(() => telemetryMessage(this.store.data()));
    protected readonly tags = computed(() => mapLoadable(this.store.data(), ({ tags }) => tags));
    protected readonly sequence = computed(() =>
        lastKnownOr(
            mapLoadable(this.store.data(), ({ sequence }) => sequence),
            null,
        ),
    );

    protected trendParams(tag: string): Record<string, string> {
        return { [TREND_PARAMS.tag]: tag };
    }
}
