import { Grid, GridCell, GridRow } from '@angular/aria/grid';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { Table, ValueDisplay, type ValueState } from '../../../ui';
import { GALLERY_TEXTS } from '../gallery.texts';

/** Sample rows: made-up values that show every state of data quality (not simulator output). */
const TURBINES: readonly { tag: string; value: number | null; state: ValueState; reason: string }[] = [
    { tag: 'WTG01.ActivePower', value: 1965.12, state: 'reliable', reason: '' },
    { tag: 'WTG02.ActivePower', value: 2104.5, state: 'reliable', reason: '' },
    { tag: 'WTG03.ActivePower', value: 1890.03, state: 'questionable', reason: 'Device stopped updating' },
    { tag: 'WTG04.ActivePower', value: 0, state: 'reliable', reason: '' },
    { tag: 'WTG05.ActivePower', value: 3012.7, state: 'reliable', reason: '' },
    { tag: 'WTG06.ActivePower', value: 2750.4, state: 'unreliable', reason: 'No communication with the device' },
    { tag: 'WTG07.ActivePower', value: null, state: 'unreliable', reason: 'No data yet' },
    { tag: 'WTG08.ActivePower', value: 2988.18, state: 'reliable', reason: '' },
];

/**
 * The table of the gallery, after egui's Table demo: options as checkboxes, rows selectable when "Clickable rows" is on.
 *
 * Design: headless behaviour, own look — a selectable table is an Angular Aria grid (arrow keys, aria-selected); a
 * plain one stays a native table with a caption and row headers. The kit's CSS highlights the row of a selected cell.
 */
@Component({
    selector: 'hmi-gallery-table',
    imports: [Grid, GridCell, GridRow, Table, ValueDisplay],
    templateUrl: './gallery-table.template.html',
    styleUrl: './gallery-table.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryTable {
    protected readonly striped = signal(false);
    protected readonly clickable = signal(true);

    protected readonly turbines = TURBINES;
    protected readonly texts = GALLERY_TEXTS;
}
