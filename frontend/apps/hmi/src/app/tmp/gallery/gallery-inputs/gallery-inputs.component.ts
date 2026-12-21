import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

import type { HmiTheme } from '../../../core/theme';
import { GALLERY_TEXTS } from '../gallery.texts';

/**
 * Inputs of egui on native elements: TextEdit, DragValue, Slider, ComboBox, ColorPicker, button variants, Hyperlink.
 *
 * Design: native first — the browser already gives these controls keyboard support, labels and screen-reader roles;
 * the kit only restyles them (src/styles/components/), so no behaviour is written here.
 */
@Component({
    selector: 'hmi-gallery-inputs',
    templateUrl: './gallery-inputs.template.html',
    styleUrl: '../gallery-card.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryInputs {
    /** Makes ids unique: the gallery renders one copy per theme. */
    public readonly theme = input.required<HmiTheme>();

    protected readonly limit = signal(80);
    protected readonly pressed = signal(true);

    protected readonly texts = GALLERY_TEXTS.inputs;

    protected setLimit(event: Event): void {
        const target = event.target;

        if (target instanceof HTMLInputElement) {
            this.limit.set(target.valueAsNumber);
        }
    }
}
