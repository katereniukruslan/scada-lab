import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { MimicSymbol, NodeStatus, SchemeNode, SymbolDefinition } from '@scadalab/mimic';

/** A vertical busbar as long as its node; lines join it anywhere. */
@Component({
    selector: 'g[hmi-busbar-symbol]',
    template: `
        <svg:line class="shape busbar" x1="0" [attr.y1]="-half()" x2="0" [attr.y2]="half()" />
        <svg:text [attr.y]="-half() - 16">{{ status().lines[0] }}</svg:text>
    `,
    styleUrl: './symbol.style.css',
    styles: `
        .busbar {
            stroke-width: 6;
        }
    `,
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class BusbarSymbol implements MimicSymbol {
    public readonly node = input.required<SchemeNode>();
    public readonly status = input.required<NodeStatus>();

    protected readonly half = computed(() => (this.node().length ?? 0) / 2);
}

export const BUSBAR_SYMBOL: SymbolDefinition = {
    component: BusbarSymbol,
    ports: { rail: { along: 'y' } },
};
