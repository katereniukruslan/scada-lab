import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

import type { HmiTheme } from '../../../core/theme';
import { GALLERY_TEXTS } from '../gallery.texts';

@Component({
    selector: 'hmi-gallery-inputs',
    templateUrl: './gallery-inputs.template.html',
    styleUrl: '../gallery-card.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryInputs {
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
