import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Loadable } from '../../../core/loadable';
import { screenLink, TREND_PARAMS } from '../../../core/navigation';
import { inNameOrder, type KnownTags } from '../../../domain/telemetry';
import { Loaded } from '../../../pattern/loadable';
import { QUALITY_REASON_TEXTS, TagValueDisplay } from '../../../pattern/telemetry';
import { injectZoneName } from '../../../pattern/zone-name';
import { Timestamp } from '../../../ui';
import { TAGS_TEXTS } from '../tags.texts';

@Component({
    selector: 'hmi-tag-table',
    imports: [Loaded, RouterLink, TagValueDisplay, Timestamp],
    templateUrl: './tag-table.template.html',
    styleUrl: './tag-table.style.css',
    host: { class: 'hmi-table-frame' },
})
export class TagTable {
    public readonly telemetry = input.required<Loadable<KnownTags>>();

    protected readonly zone = injectZoneName();
    protected readonly texts = TAGS_TEXTS;
    protected readonly reasons = QUALITY_REASON_TEXTS;
    protected readonly trendsLink = screenLink('trends');

    protected readonly tags = computed(() => Loadable.map(this.telemetry(), ({ tags }) => inNameOrder(tags)));
    protected readonly sequence = computed(() => Loadable.lastKnownOr(this.telemetry(), null)?.sequence ?? null);

    protected trendParams(tag: string): Record<string, string> {
        return { [TREND_PARAMS.tag]: tag };
    }
}
