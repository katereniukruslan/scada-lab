import { computed, inject, Injectable, linkedSignal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute, Router } from '@angular/router';

import { mapLoadable, toStale, type Loadable } from '../../../core/loadable';
import { TREND_PARAMS } from '../../../core/navigation';
import { NOW } from '../../../core/time';
import { tagHistoryResource } from '../../../domain/history';
import { lastKnownTags, TelemetryStore } from '../../../domain/telemetry';
import { dataMessage, screenStatus } from '../../../pattern/data-status';
import { VALUE_STATES } from '../../../pattern/telemetry';
import { TIME_FORMAT, type TimeRange, type TrendSpan } from '../../../ui';
import { fitPeriod, isLongest, isShortest, stepPeriod, trendPeriodOf, type TrendStep } from '../trend-period';
import { trendRangeOf } from '../trend-range';
import { TRENDS_TEXTS } from '../trends.texts';

interface ChartSource {
    readonly tag: string | null;
    readonly data: Loadable<TimeRange & { readonly spans: readonly TrendSpan[] }>;
}

/** What the Trends screen shows and does, without how it is drawn. Provided by the screen, so it lives as long as it. */
@Injectable()
export class TrendsView {
    private readonly router = inject(Router);
    private readonly route = inject(ActivatedRoute);
    private readonly telemetry = inject(TelemetryStore);
    private readonly timeFormat = inject(TIME_FORMAT);
    private readonly now = inject(NOW);

    private readonly address = toSignal(this.route.queryParamMap, { requireSync: true });

    private readonly tags = computed(() => lastKnownTags(this.telemetry.data()));

    /** `null` when the address has none. */
    public readonly tag = computed(() => {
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

    public readonly range = computed(() =>
        this.period().kind === 'last' ? trendRangeOf(this.address().get(TREND_PARAMS.range)) : null,
    );

    public readonly periodText = computed(() => {
        const period = this.period();

        return period.kind === 'last'
            ? TRENDS_TEXTS.live
            : TRENDS_TEXTS.past(
                  this.timeFormat.format(period.from, 'dateTime'),
                  this.timeFormat.format(period.to, 'dateTime'),
                  this.timeFormat.zoneName(period.to),
              );
    });

    public readonly steps = computed(() => {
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
    public readonly tagNames = computed(() => {
        const names = this.tags().map(({ name }) => name);
        const tag = this.tag();

        return tag === null || names.includes(tag) ? names : [tag, ...names];
    });

    /** The history does not keep units. */
    public readonly unit = computed(() => this.tags().find(({ name }) => name === this.tag())?.unit ?? '');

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
    public readonly chart = linkedSignal<ChartSource, ChartSource['data']>({
        source: () => ({ tag: this.tag(), data: this.drawn() }),
        computation: ({ tag, data }, previous) =>
            data.state === 'loading' && previous?.source.tag === tag ? toStale(previous.value) : data,
    }).asReadonly();

    /** Without a tag in the address no history is loading; what matters then is whether there are tags to choose from. */
    public readonly status = screenStatus(() => {
        if (this.tag() !== null) return dataMessage(this.history(), TRENDS_TEXTS.loading);

        return this.tags().length > 0 ? null : dataMessage(this.telemetry.data(), TRENDS_TEXTS.loadingTags);
    });

    public show(period: TimeRange): void {
        const { from, to } = fitPeriod(period, this.now());

        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { [TREND_PARAMS.from]: from.toISOString(), [TREND_PARAMS.to]: to.toISOString() },
            queryParamsHandling: 'merge',
        });
    }

    public step(name: TrendStep): void {
        this.show(stepPeriod(name, this.period(), this.now()));
    }

    public choose(tag: string): void {
        void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: { [TREND_PARAMS.tag]: tag },
            queryParamsHandling: 'merge',
        });
    }
}
