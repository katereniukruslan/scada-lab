import { ChangeDetectionStrategy, Component, computed, inject, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';

import { mapLoadable, outdated, type Loadable } from '../../../core/loadable';
import { TREND_PARAMS } from '../../../core/navigation';
import { tagHistoryResource } from '../../../domain/history';
import { knownTags, TelemetryStore } from '../../../domain/telemetry';
import { dataStatus } from '../../../pattern/data-status';
import { VALUE_STATES } from '../../../pattern/telemetry';
import { EmptyState, ScreenFrame, TIME_DISPLAY, TrendChart, type TimeRange, type TrendSpan } from '../../../ui';
import { fitPeriod, isLongest, isShortest, scalePeriod, shiftPeriod, trendPeriodOf } from '../trend-period';
import { TREND_RANGES, trendRangeOf } from '../trend-range';
import { TRENDS_TEXTS } from '../trends.texts';

type TrendStep = keyof (typeof TRENDS_TEXTS)['steps'];

const STEPS: Record<TrendStep, (shown: TimeRange, now: Date) => TimeRange> = {
    zoomIn: (shown, now) => scalePeriod(shown, 0.5, now),
    zoomOut: (shown, now) => scalePeriod(shown, 2, now),
    earlier: (shown, now) => shiftPeriod(shown, -0.5, now),
    later: (shown, now) => shiftPeriod(shown, 0.5, now),
};

interface ChartSource {
    readonly tag: string | null;
    readonly data: Loadable<TimeRange & { readonly spans: readonly TrendSpan[] }>;
}

/**
 * One tag over the last minutes or hours, or over a period of the past. All of it is in the URL: the link shows a
 * colleague the same, and Back is the way out of a zoom.
 */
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
    private readonly display = inject(TIME_DISPLAY);

    private readonly address = toSignal(this.route.queryParamMap, { requireSync: true });

    protected readonly texts = TRENDS_TEXTS;
    protected readonly ranges = TREND_RANGES.map((range) => ({
        range,
        params: { [TREND_PARAMS.range]: range, [TREND_PARAMS.from]: null, [TREND_PARAMS.to]: null },
    }));

    private readonly tags = computed(() => knownTags(this.telemetry.data()));

    /** `null` when the address has none. */
    protected readonly tag = computed(() => {
        const tag = this.address().get(TREND_PARAMS.tag);

        return tag === '' ? null : tag;
    });

    private readonly period = computed(() =>
        trendPeriodOf(
            trendRangeOf(this.address().get(TREND_PARAMS.range)),
            this.address().get(TREND_PARAMS.from),
            this.address().get(TREND_PARAMS.to),
        ),
    );

    /** `null` for a period of the past: none of the ranges until now is shown. */
    protected readonly range = computed(() =>
        this.period().kind === 'last' ? trendRangeOf(this.address().get(TREND_PARAMS.range)) : null,
    );

    /** A chart of the past looks like a live one, so it is said. */
    protected readonly periodText = computed(() => {
        const period = this.period();

        return period.kind === 'last'
            ? TRENDS_TEXTS.live
            : TRENDS_TEXTS.past(
                  this.display.format(period.from, 'dateTime'),
                  this.display.format(period.to, 'dateTime'),
                  this.display.zoneName(period.to),
              );
    });

    protected readonly steps = computed(() => {
        const period = this.period();
        const endsNow = period.kind === 'last';

        return [
            { name: 'zoomIn', disabled: !endsNow && isShortest(period) },
            { name: 'zoomOut', disabled: endsNow || isLongest(period) },
            { name: 'earlier', disabled: false },
            { name: 'later', disabled: endsNow },
        ] as const;
    });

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

        return tag === null ? null : { tag, period: this.period() };
    });

    private readonly history = tagHistoryResource(this.query);

    private readonly drawn = computed(() =>
        mapLoadable(this.history(), ({ from, to, spans }) => ({
            from,
            to,
            spans: spans.map((span) => ({
                from: span.from,
                to: span.to,
                min: span.min,
                max: span.max,
                mean: span.mean,
                state: VALUE_STATES[span.quality],
            })),
        })),
    );

    /** While another period of the same tag is on its way, the one before stays, dimmed: the keyboard focus is in it. */
    protected readonly chart = linkedSignal<ChartSource, ChartSource['data']>({
        source: () => ({ tag: this.tag(), data: this.drawn() }),
        computation: ({ tag, data }, previous) =>
            data.state === 'loading' && previous?.source.tag === tag ? outdated(previous.value) : data,
    });

    /** Without a tag nothing is loading: the screen itself says what to do. */
    protected readonly status = computed(() =>
        this.tag() === null ? null : dataStatus(this.history(), TRENDS_TEXTS.loading),
    );

    protected show(period: TimeRange): void {
        const { from, to } = fitPeriod(period, new Date());

        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { [TREND_PARAMS.from]: from.toISOString(), [TREND_PARAMS.to]: to.toISOString() },
            queryParamsHandling: 'merge',
        });
    }

    protected step(name: TrendStep): void {
        const now = new Date();
        const period = this.period();
        const shown = period.kind === 'last' ? { from: new Date(now.getTime() - period.lengthMs), to: now } : period;

        this.show(STEPS[name](shown, now));
    }

    protected choose(tag: string): void {
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { [TREND_PARAMS.tag]: tag },
            queryParamsHandling: 'merge',
        });
    }
}
