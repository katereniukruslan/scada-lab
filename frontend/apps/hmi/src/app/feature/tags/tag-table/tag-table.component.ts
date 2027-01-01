import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Loadable } from '../../../core/loadable';
import { screenLink } from '../../../core/navigation';
import { inNameOrder, type KnownTags } from '../../../domain/telemetry';
import { Loaded } from '../../../pattern/loadable';
import { QUALITY_REASON_TEXTS, TagValueDisplay } from '../../../pattern/telemetry';
import { injectZoneName } from '../../../pattern/zone-name';
import { Timestamp } from '../../../ui';
import { TAGS_TEXTS } from '../tags.texts';
import { TrendParamsPipe } from './trend-params.pipe';

@Component({
    selector: 'hmi-tag-table',
    imports: [Loaded, RouterLink, TrendParamsPipe, TagValueDisplay, Timestamp],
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
    // LIVE-2: the caption lives outside the loaded table body.
    protected readonly caption = computed(() => {
        const data = this.telemetry();

        if (data.state === 'stale') return this.texts.lastSequence(data.last.sequence);

        return this.texts.sequence(Loadable.isCurrent(data) ? data.value.sequence : null);
    });
}
