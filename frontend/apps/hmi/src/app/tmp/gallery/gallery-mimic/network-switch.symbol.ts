import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { MimicSymbol, NodeStatus, SchemeNode } from '@scadalab/mimic';

/** A network switch: a box with its name. */
@Component({
    selector: 'g[hmi-network-switch-symbol]',
    template: `
        <svg:rect class="body" x="-45" y="-18" width="90" height="36" rx="3" />
        <svg:text class="name" y="5">{{ node().id }}</svg:text>
        <svg:text class="line" x="52" y="-24">{{ status().lines[0] }}</svg:text>
    `,
    styleUrl: './gallery-symbol.style.css',
    host: { '[attr.data-condition]': 'status().condition' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NetworkSwitchSymbol implements MimicSymbol {
    public readonly node = input.required<SchemeNode>();
    public readonly status = input.required<NodeStatus>();
}
