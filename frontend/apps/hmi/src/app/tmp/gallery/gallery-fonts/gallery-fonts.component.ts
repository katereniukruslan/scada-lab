import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { ChangeDetectionStrategy, Component, model } from '@angular/core';

import { HMI_FONTS, type HmiFont } from '../../../core/theme';
import { GALLERY_TEXTS } from '../gallery.texts';

@Component({
    selector: 'hmi-gallery-fonts',
    imports: [Toolbar, ToolbarWidget],
    templateUrl: './gallery-fonts.template.html',
    styleUrl: './gallery-fonts.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryFonts {
    public readonly font = model.required<HmiFont>();

    protected readonly fonts = HMI_FONTS;
    protected readonly texts = GALLERY_TEXTS.font;
}
