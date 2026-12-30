import { Component } from '@angular/core';

import { GALLERY_TEXTS } from '../gallery.texts';

@Component({
    selector: 'hmi-gallery-legibility',
    templateUrl: './gallery-legibility.template.html',
    styleUrls: ['../gallery-card.style.css', './gallery-legibility.style.css'],
})
export class GalleryLegibility {
    protected readonly texts = GALLERY_TEXTS.font.legibility;
}
