import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { MimicSymbol, NodeState, SchemeCell, SchemeNode } from '@scadalab/mimic';

const BAR_WIDTH = 60;

/** One turbine of the diagram: everything stands on the vertical axis of the cell, from its top down (ADR-0037). */
@Component({
    selector: 'g[hmi-turbine-symbol]',
    templateUrl: './turbine-symbol.template.html',
    styleUrl: './turbine-symbol.style.css',
    host: { '[attr.data-condition]': 'state().condition' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class TurbineSymbol implements MimicSymbol {
    protected readonly barWidth = BAR_WIDTH;

    public readonly node = input.required<SchemeNode>();
    public readonly state = input.required<NodeState>();
    public readonly cell = input.required<SchemeCell>();

    protected readonly filled = computed(() => (this.state().level ?? 0) * BAR_WIDTH);
    protected readonly fromTop = computed(() => `translate(0 ${String(-this.cell().height / 2)})`);
}
