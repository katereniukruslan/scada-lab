import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { TREND_PARAMS } from '../../../core/navigation';
import { tagHistoryResource } from '../../../domain/history';
import { TelemetryStore } from '../../../domain/telemetry';
import { VALUE_STATES } from '../../../pattern/telemetry';
import { EmptyState, ScreenFrame, TrendChart, type StatusMessage } from '../../../ui';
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

    /** `null` when the address has none. */
    protected readonly tag = computed(() => {
        const tag = this.address().get(TREND_PARAMS.tag);

        return tag === '' ? null : tag;
    });
    protected readonly range = computed(() => trendRangeOf(this.address().get(TREND_PARAMS.range)));

    /** The tag of the address is offered even when the SCADA does not have it now: its history may still be there. */
    protected readonly tagNames = computed(() => {
        const names = this.telemetry.tags().map(({ name }) => name);
        const tag = this.tag();

        return tag === null || names.includes(tag) ? names : [tag, ...names];
    });

    /** The history does not keep units. */
    protected readonly unit = computed(() => this.telemetry.tags().find(({ name }) => name === this.tag())?.unit ?? '');

    private readonly query = computed(() => {
        const tag = this.tag();

        return tag === null ? null : { tag, lengthMs: TREND_RANGE_MS[this.range()] };
    });

    private readonly resource = tagHistoryResource(this.query);

    protected readonly chart = computed(() => {
        const history = this.resource.history();

        return history === null
            ? null
            : {
                  from: history.from,
                  to: history.to,
                  spans: history.spans.map(({ from, to, min, max, quality }) => ({
                      from,
                      to,
                      min,
                      max,
                      state: VALUE_STATES[quality],
                  })),
              };
    });

    /** The last refresh failed: what is drawn is older than it looks. */
    protected readonly isStale = computed(() => this.resource.error() !== null);

    protected readonly status = computed((): StatusMessage | null => {
        const error = this.resource.error();

        if (error !== null) return { level: 'critical', text: error };

        return this.resource.isLoading() ? { level: 'normal', text: TRENDS_TEXTS.loading } : null;
    });

    protected choose(tag: string): void {
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { [TREND_PARAMS.tag]: tag },
            queryParamsHandling: 'merge',
        });
    }
}
