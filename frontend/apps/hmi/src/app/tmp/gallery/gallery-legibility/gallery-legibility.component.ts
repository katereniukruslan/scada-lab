import { ChangeDetectionStrategy, Component } from '@angular/core';

import { GALLERY_TEXTS } from '../gallery.texts';

/**
 * Samples where a font can mislead an operator: confusable glyphs in text and in tag names, Polish diacritics (EU and
 * Poland market) and live values in tabular figures, which keep their width while they change.
 */
@Component({
    selector: 'hmi-gallery-legibility',
    templateUrl: './gallery-legibility.template.html',
    styleUrls: ['../gallery-card.style.css', './gallery-legibility.style.css'],
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryLegibility {
    protected readonly texts = GALLERY_TEXTS.font.legibility;
}
