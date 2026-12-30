import { Toolbar, ToolbarWidget } from '@angular/aria/toolbar';
import { ChangeDetectionStrategy, Component, signal } from '@angular/core';

import { HMI_DENSITIES, HMI_THEMES, type HmiDensity, type HmiFont } from '../../../core/theme';
import { MessageText, ValueDisplay, type MessageLevel, type ValueState } from '../../../ui';
import { GalleryContainers } from '../gallery-containers/gallery-containers.component';
import { GalleryFonts } from '../gallery-fonts/gallery-fonts.component';
import { GalleryIndicators } from '../gallery-indicators/gallery-indicators.component';
import { GalleryInputs } from '../gallery-inputs/gallery-inputs.component';
import { GalleryLegibility } from '../gallery-legibility/gallery-legibility.component';
import { GalleryMimic } from '../gallery-mimic/gallery-mimic.component';
import { GalleryTable } from '../gallery-table/gallery-table.component';
import { GalleryTrends } from '../gallery-trends/gallery-trends.component';
import { GALLERY_TEXTS } from '../gallery.texts';

/** Colour roles of tokens.rs and the egui widget layer, as the gallery lists them. */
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

const LEVELS: readonly MessageLevel[] = ['normal', 'warning', 'critical'];

/** The texts are `as const`: a signal takes the union of the samples, not the literal of the first one. */
type SelectableLabel = (typeof GALLERY_TEXTS.selectable)[number];
type WordOrder = (typeof GALLERY_TEXTS.radioSamples)[number];

/**
 * Lab → Gallery: every element of the design system in both themes side by side, as egui's demo shows its widgets.
 *
 * Design: a living style guide — the screen renders the real components with the real tokens, so it cannot drift from
 * the product (HMI_DESIGN_SPEC COMPOSITION_RULES CR-012: every shared component has a Gallery example). The density
 * switch sets data-hmi-density on the gallery only, so all profiles can be compared without changing the application's
 * own density (CR-008). The typeface switch (GalleryFonts) works the same way with data-hmi-font.
 */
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
        MessageText,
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
