import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { TREND_PARAMS } from '../../../core/navigation';
import { Loaded } from '../../../pattern/loadable';
import { ScreenFrame } from '../../../pattern/screen-frame';
import { Placeholder, TrendChart } from '../../../ui';
import { TREND_RANGES } from '../trend-range';
import { TRENDS_TEXTS } from '../trends.texts';
import { TrendsView } from './trends-view';

@Component({
    selector: 'hmi-trends-screen',
    imports: [Loaded, Placeholder, RouterLink, ScreenFrame, TrendChart],
    providers: [TrendsView],
    templateUrl: './trends-screen.template.html',
    styleUrl: './trends-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TrendsScreen {
    protected readonly view = inject(TrendsView);

    protected readonly texts = TRENDS_TEXTS;
    protected readonly ranges = TREND_RANGES.map((range) => ({
        range,
        params: { [TREND_PARAMS.range]: range, [TREND_PARAMS.from]: null, [TREND_PARAMS.to]: null },
    }));
}
