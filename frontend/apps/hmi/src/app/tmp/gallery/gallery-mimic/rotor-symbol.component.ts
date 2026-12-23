import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { MimicSymbol, NodeState, SchemeNode } from '@scadalab/mimic';

/** A turbine seen from the network: only whether there is a path to it. */
@Component({
    selector: 'g[hmi-rotor-symbol]',
    template: `
        <svg:circle class="body" r="24" />
        <svg:path class="body" d="M0 0 L0 -17 M0 0 L14.7 8.5 M0 0 L-14.7 8.5" />
        <svg:text class="name side" x="34" y="0">{{ node().id }}</svg:text>
        <svg:text class="line" x="34" y="18">{{ state().lines[0] }}</svg:text>
    `,
    styleUrl: './gallery-symbol.style.css',
    host: { '[attr.data-condition]': 'state().condition' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RotorSymbol implements MimicSymbol {
    public readonly node = input.required<SchemeNode>();
    public readonly state = input.required<NodeState>();
}
