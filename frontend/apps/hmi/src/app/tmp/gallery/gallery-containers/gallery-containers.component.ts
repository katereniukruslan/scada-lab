import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { HmiTheme } from '../../../core/theme';
import { GALLERY_TEXTS } from '../gallery.texts';

/**
 * Containers of egui: Frame::group, Window, Menu, Tooltip, Modal, ScrollArea.
 *
 * Design: native first — the menu is a popover and the modal a <dialog>: the browser handles the top layer, Escape,
 * light dismiss and returning focus, so the gallery holds no open/closed state of its own.
 */
@Component({
    selector: 'hmi-gallery-containers',
    templateUrl: './gallery-containers.template.html',
    styleUrl: '../gallery-card.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryContainers {
    /** Makes ids unique: the gallery renders one copy per theme. */
    public readonly theme = input.required<HmiTheme>();

    protected readonly texts = GALLERY_TEXTS.containers;
}
