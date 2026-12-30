import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { HmiTheme } from '../../../core/theme';
import { GALLERY_TEXTS } from '../gallery.texts';

@Component({
    selector: 'hmi-gallery-containers',
    templateUrl: './gallery-containers.template.html',
    styleUrl: '../gallery-card.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryContainers {
    public readonly theme = input.required<HmiTheme>();

    protected readonly texts = GALLERY_TEXTS.containers;
}
