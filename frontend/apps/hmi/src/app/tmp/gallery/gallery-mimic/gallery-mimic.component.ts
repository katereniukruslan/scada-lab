import { ChangeDetectionStrategy, Component, computed, signal } from '@angular/core';

import { Mimic, type MimicSymbols } from '@scadalab/mimic';

import { GALLERY_TEXTS } from '../gallery.texts';
import { NetworkSwitchSymbol } from './network-switch.symbol';
import { RING_LINKS, RING_SCHEME, ringStatuses, type RingLink } from './ring';
import { RotorSymbol } from './rotor.symbol';

const SYMBOLS: MimicSymbols = {
    switch: {
        component: NetworkSwitchSymbol,
        ports: { left: { x: -45, y: 0 }, right: { x: 45, y: 0 }, top: { x: 0, y: -18 }, bottom: { x: 0, y: 18 } },
    },
    turbine: { component: RotorSymbol, ports: { top: { x: 0, y: -24 }, bottom: { x: 0, y: 24 } } },
};

/** The diagram engine without a SCADA (ADR-0036): a ring of switches on made-up statuses. */
@Component({
    selector: 'hmi-gallery-mimic',
    imports: [Mimic],
    templateUrl: './gallery-mimic.template.html',
    styleUrl: '../gallery-card.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GalleryMimic {
    protected readonly scheme = RING_SCHEME;
    protected readonly symbols = SYMBOLS;
    protected readonly links = RING_LINKS;
    protected readonly texts = GALLERY_TEXTS.mimic;

    protected readonly cut = signal<ReadonlySet<RingLink>>(new Set());
    protected readonly unknown = signal<ReadonlySet<RingLink>>(new Set());

    protected readonly statuses = computed(() => ringStatuses(this.cut(), this.unknown()));

    protected toggled(links: ReadonlySet<RingLink>, link: RingLink): ReadonlySet<RingLink> {
        return new Set(RING_LINKS.filter((other) => (other === link) !== links.has(other)));
    }
}
