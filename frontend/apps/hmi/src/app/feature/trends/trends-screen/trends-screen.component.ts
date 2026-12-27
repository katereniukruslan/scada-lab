import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { mapLoadable } from '../../../core/loadable';
import { TREND_PARAMS } from '../../../core/navigation';
import { tagHistoryResource } from '../../../domain/history';
import { knownTags, TelemetryStore } from '../../../domain/telemetry';
import { dataStatus } from '../../../pattern/data-status';
import { VALUE_STATES } from '../../../pattern/telemetry';
import { EmptyState, ScreenFrame, TrendChart } from '../../../ui';
import { TREND_RANGE_MS, TREND_RANGES, trendRangeOf } from '../trend-range';
import { TRENDS_TEXTS } from '../trends.texts';

/** One tag over the last minutes or hours. The tag and the range are in the URL: the link shows a colleague the same. */
@Component({
    selector: 'hmi-trends-screen',
    imports: [EmptyState, RouterLink, ScreenFrame, TrendChart],
    templateUrl: './trends-screen.template.html',
    styleUrl: './trends-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrendsScreen {
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly telemetry = inject(TelemetryStore);

    private readonly address = toSignal(this.route.queryParamMap, { requireSync: true });

    protected readonly texts = TRENDS_TEXTS;
    protected readonly ranges = TREND_RANGES.map((range) => ({ range, params: { [TREND_PARAMS.range]: range } }));

    private readonly tags = computed(() => knownTags(this.telemetry.data()));

    /** `null` when the address has none. */
    protected readonly tag = computed(() => {
        const tag = this.address().get(TREND_PARAMS.tag);

        return tag === '' ? null : tag;
    });
    protected readonly range = computed(() => trendRangeOf(this.address().get(TREND_PARAMS.range)));

    /** The tag of the address is offered even when the SCADA does not have it now: its history may still be there. */
    protected readonly tagNames = computed(() => {
        const names = this.tags().map(({ name }) => name);
        const tag = this.tag();

        return tag === null || names.includes(tag) ? names : [tag, ...names];
    });

    /** The history does not keep units. */
    protected readonly unit = computed(() => this.tags().find(({ name }) => name === this.tag())?.unit ?? '');

    private readonly query = computed(() => {
        const tag = this.tag();

        return tag === null ? null : { tag, lengthMs: TREND_RANGE_MS[this.range()] };
    });

    private readonly history = tagHistoryResource(this.query);

    protected readonly chart = computed(() =>
        mapLoadable(this.history(), ({ from, to, spans }) => ({
            from,
            to,
            spans: spans.map((span) => ({
                from: span.from,
                to: span.to,
                min: span.min,
                max: span.max,
                state: VALUE_STATES[span.quality],
            })),
        })),
    );

    /** Without a tag nothing is loading: the screen itself says what to do. */
    protected readonly status = computed(() =>
        this.tag() === null ? null : dataStatus(this.history(), TRENDS_TEXTS.loading),
    );

    protected choose(tag: string): void {
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { [TREND_PARAMS.tag]: tag },
            queryParamsHandling: 'merge',
        });
    }
}
