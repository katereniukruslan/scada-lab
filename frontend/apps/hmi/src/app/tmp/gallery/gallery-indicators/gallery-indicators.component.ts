import { AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger } from '@angular/aria/accordion';
import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { HmiTheme } from '../../../core/theme';
import { GALLERY_TEXTS } from '../gallery.texts';

@Component({
    selector: 'hmi-gallery-indicators',
    imports: [AccordionContent, AccordionGroup, AccordionPanel, AccordionTrigger],
    templateUrl: './gallery-indicators.template.html',
    styleUrl: '../gallery-card.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryIndicators {
    public readonly theme = input.required<HmiTheme>();

    protected readonly progress = 62;
    protected readonly texts = GALLERY_TEXTS.indicators;
}
