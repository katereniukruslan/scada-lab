import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { HMI_DENSITIES, HMI_THEMES, type HmiDensity, type HmiFont } from '../../../core/theme';
import { NoticeText, ValueDisplay, type NoticeLevel, type ValueState } from '../../../ui';
import { GalleryContainers } from '../gallery-containers/gallery-containers.component';
import { GalleryFonts } from '../gallery-fonts/gallery-fonts.component';
import { GalleryIndicators } from '../gallery-indicators/gallery-indicators.component';
import { GalleryInputs } from '../gallery-inputs/gallery-inputs.component';
import { GalleryLegibility } from '../gallery-legibility/gallery-legibility.component';
import { GalleryMimic } from '../gallery-mimic/gallery-mimic.component';
import { GalleryTable } from '../gallery-table/gallery-table.component';
import { GalleryTrends } from '../gallery-trends/gallery-trends.component';
import { GALLERY_TEXTS } from '../gallery.texts';

const SWATCHES = [
    '--hmi-color-canvas',
    '--hmi-color-panel',
    '--hmi-color-card',
    '--hmi-color-control',
    '--hmi-color-border',
    '--hmi-color-text-primary',
    '--hmi-color-text-secondary',
    '--hmi-color-status-normal',
    '--hmi-color-alarm-warning',
    '--hmi-color-alarm-critical',
    '--hmi-color-selection-fill',
    '--hmi-color-selection-active',
] as const;

const VALUES: readonly { value: number | null; state: ValueState }[] = [
    { value: 1965.12, state: 'reliable' },
    { value: 1965.12, state: 'questionable' },
    { value: 1965.12, state: 'unreliable' },
    { value: null, state: 'unreliable' },
];

const LEVELS: readonly NoticeLevel[] = ['normal', 'warning', 'critical'];

type SelectableLabel = (typeof GALLERY_TEXTS.selectable)[number];
type WordOrder = (typeof GALLERY_TEXTS.radioSamples)[number];

@Component({
    selector: 'hmi-gallery-screen',
    imports: [
        GalleryContainers,
        GalleryFonts,
        GalleryIndicators,
        GalleryInputs,
        GalleryLegibility,
        GalleryMimic,
        GalleryTable,
        GalleryTrends,
        NoticeText,
        Toolbar,
        ToolbarWidget,
        ValueDisplay,
    ],
    templateUrl: './gallery-screen.template.html',
    styleUrl: './gallery-screen.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryScreen {
    protected readonly selected = signal<SelectableLabel>(GALLERY_TEXTS.selectable[0]);
    protected readonly density = signal<HmiDensity>('compact');
    protected readonly font = signal<HmiFont>('plex');
    protected readonly wordOrder = signal<WordOrder>(GALLERY_TEXTS.radioSamples[0]);

    protected readonly densities = HMI_DENSITIES;
    protected readonly themes = HMI_THEMES;
    protected readonly swatches = SWATCHES;
    protected readonly values = VALUES;
    protected readonly levels = LEVELS;
    protected readonly texts = GALLERY_TEXTS;
}
