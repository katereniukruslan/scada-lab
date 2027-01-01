import { computed, inject, Injectable, linkedSignal } from '@angular/core';

import { Loadable } from '../../../core/loadable';
import { PAGE_URL, TREND_PARAMS } from '../../../core/navigation';
import { NOW } from '../../../core/time';
import { tagHistoryResource } from '../../../domain/history';
import { inNameOrder, lastKnownTags, TelemetryStore } from '../../../domain/telemetry';
import { loadableNotice } from '../../../pattern/loadable';
import { VALUE_STATES } from '../../../pattern/telemetry';
import type { TimeRange, TrendSpan } from '../../../ui';
import { trendPeriod, type TrendStep } from '../trend-period';
import { trendRangeOf } from '../trend-range';
import { TRENDS_TEXTS } from '../trends.texts';

interface ChartSource {
    readonly tag: string | null;
    readonly data: Loadable<TimeRange & { readonly spans: readonly TrendSpan[] }>;
}

@Injectable()
export class TrendsView {
    private readonly telemetry = inject(TelemetryStore);
    private readonly now = inject(NOW);

    private readonly url = inject(PAGE_URL);

    private readonly tags = computed(() => lastKnownTags(this.telemetry.data()));

    public readonly tag = computed(() => {
        const tag = this.url.queryParam(TREND_PARAMS.tag);

        return tag === '' ? null : tag;
    });

    public readonly period = computed(() =>
        trendPeriod.of(
            trendRangeOf(this.url.queryParam(TREND_PARAMS.range)),
            this.url.queryParam(TREND_PARAMS.from),
            this.url.queryParam(TREND_PARAMS.to),
            this.now(),
        ),
    );

    public readonly range = computed(() =>
        this.period().kind === 'last' ? trendRangeOf(this.url.queryParam(TREND_PARAMS.range)) : null,
    );

    public readonly tagNames = computed(() => {
        const names = inNameOrder(this.tags()).map(({ name }) => name);
        const tag = this.tag();

        return tag === null || names.includes(tag) ? names : [tag, ...names];
    });

    public readonly unit = computed(() => this.tags().get(this.tag() ?? '')?.unit ?? '');

    private readonly query = computed(() => {
        const tag = this.tag();

        return tag === null ? null : { tag, period: this.period() };
    });

    private readonly history = tagHistoryResource(this.query);

    private readonly drawn = computed(() =>
        Loadable.map(this.history(), ({ from, to, spans }) => ({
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

    public readonly chart = linkedSignal<ChartSource, ChartSource['data']>({
        source: () => ({ tag: this.tag(), data: this.drawn() }),
        computation: ({ tag, data }, previous) =>
            data.state === 'loading' && previous?.source.tag === tag ? Loadable.toStale(previous.value) : data,
    }).asReadonly();

    public readonly notice = computed(() => {
        if (this.tag() !== null) return loadableNotice(this.history(), TRENDS_TEXTS.loading);

        return this.tags().size > 0 ? null : loadableNotice(this.telemetry.data(), TRENDS_TEXTS.loadingTags);
    });

    public show(period: TimeRange): void {
        const { from, to } = trendPeriod.fit(period, this.now());

        this.url.changeQuery({ [TREND_PARAMS.from]: from.toISOString(), [TREND_PARAMS.to]: to.toISOString() });
    }

    public step(name: TrendStep): void {
        this.show(trendPeriod.step(name, this.period(), this.now()));
    }

    public choose(tag: string): void {
        this.url.changeQuery({ [TREND_PARAMS.tag]: tag });
    }
}
