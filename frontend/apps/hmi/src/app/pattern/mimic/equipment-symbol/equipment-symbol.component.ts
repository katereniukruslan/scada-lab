import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { MimicSymbol, NodeState, SchemeNode } from '@scadalab/mimic';

/** Equipment without measurements: its shape by kind and its name. */
@Component({
    selector: 'g[hmi-equipment-symbol]',
    templateUrl: './equipment-symbol.template.html',
    styleUrl: './equipment-symbol.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EquipmentSymbol implements MimicSymbol {
    public readonly node = input.required<SchemeNode>();
    public readonly state = input.required<NodeState>();

    protected readonly half = computed(() => (this.node().length ?? 0) / 2);
}
