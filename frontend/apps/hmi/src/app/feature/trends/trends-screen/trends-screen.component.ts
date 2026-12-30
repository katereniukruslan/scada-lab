import { Component, inject } from '@angular/core';

import { Loaded } from '../../../pattern/loadable';
import { ScreenFrame } from '../../../pattern/screen-frame';
import { Placeholder, TrendChart } from '../../../ui';
import { TrendFilter } from '../trend-filter/trend-filter.component';
import { TRENDS_TEXTS } from '../trends.texts';
import { TrendsView } from './trends-view';

@Component({
    selector: 'hmi-trends-screen',
    imports: [Loaded, Placeholder, ScreenFrame, TrendChart, TrendFilter],
    providers: [TrendsView],
    templateUrl: './trends-screen.template.html',
    styleUrl: './trends-screen.style.css',
})
export class TrendsScreen {
    protected readonly view = inject(TrendsView);

    protected readonly texts = TRENDS_TEXTS;
}
