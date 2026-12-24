import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { MimicSymbol, NodeStatus, SchemeNode, SymbolDefinition } from '@scadalab/mimic';

/** The external grid the station is connected to. */
@Component({
    selector: 'g[hmi-grid-symbol]',
    template: `
        <svg:rect class="shape" x="-24" y="-24" width="48" height="48" />
        <svg:path class="shape" d="M-24 24 L24 -24 M-24 0 L0 -24 M0 24 L24 0" />
        <svg:text y="50">{{ status().lines[0] }}</svg:text>
    `,
    styleUrl: './symbol.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class GridSymbol implements MimicSymbol {
    public readonly node = input.required<SchemeNode>();
    public readonly status = input.required<NodeStatus>();
}

export const GRID_SYMBOL: SymbolDefinition = {
    component: GridSymbol,
    ports: { out: { x: 24, y: 0 } },
};
