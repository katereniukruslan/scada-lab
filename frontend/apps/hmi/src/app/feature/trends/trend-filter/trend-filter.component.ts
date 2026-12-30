import { Component, computed, inject, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TREND_PARAMS } from '../../../core/navigation';
import type { HistoryPeriod } from '../../../domain/history';
import { TIME_FORMAT } from '../../../ui';
import { trendPeriod, type TrendStep } from '../trend-period';
import { TREND_RANGES, type TrendRange } from '../trend-range';
import { TRENDS_TEXTS } from '../trends.texts';

@Component({
    selector: 'hmi-trend-filter',
    imports: [RouterLink],
    templateUrl: './trend-filter.template.html',
    styleUrl: './trend-filter.style.css',
})
export class TrendFilter {
    private readonly timeFormat = inject(TIME_FORMAT);

    public readonly tag = input.required<string | null>();
    public readonly tagNames = input.required<readonly string[]>();
    public readonly period = input.required<HistoryPeriod>();
    public readonly range = input.required<TrendRange | null>();

    public readonly tagChosen = output<string>();
    public readonly stepped = output<TrendStep>();

    protected readonly texts = TRENDS_TEXTS;
    protected readonly ranges = TREND_RANGES.map((range) => ({
        range,
        params: { [TREND_PARAMS.range]: range, [TREND_PARAMS.from]: null, [TREND_PARAMS.to]: null },
    }));

    protected readonly periodText = computed(() => {
        const period = this.period();

        return period.kind === 'last'
            ? TRENDS_TEXTS.live
            : TRENDS_TEXTS.past(
                  this.timeFormat.format(period.from, 'dateTime'),
                  this.timeFormat.format(period.to, 'dateTime'),
                  this.timeFormat.zoneName(period.to),
              );
    });

    protected readonly steps = computed(() => {
        const period = this.period();
        const endsNow = period.kind === 'last';

        return [
            { name: 'zoomIn', disabled: !endsNow && trendPeriod.isShortest(period) },
            { name: 'zoomOut', disabled: endsNow || trendPeriod.isLongest(period) },
            { name: 'earlier', disabled: false },
            { name: 'later', disabled: endsNow },
        ] as const;
    });
}
