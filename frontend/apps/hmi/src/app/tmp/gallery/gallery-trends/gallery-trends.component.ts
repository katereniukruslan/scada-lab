import { ChangeDetectionStrategy, Component } from '@angular/core';

import { TrendChart } from '../../../ui';
import { GALLERY_TEXTS } from '../gallery.texts';
import { TREND_SAMPLES } from './trend-samples';

@Component({
    selector: 'hmi-gallery-trends',
    imports: [TrendChart],
    templateUrl: './gallery-trends.template.html',
    styleUrl: '../gallery-card.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryTrends {
    protected readonly samples = TREND_SAMPLES;
    protected readonly texts = GALLERY_TEXTS.trends;
}
