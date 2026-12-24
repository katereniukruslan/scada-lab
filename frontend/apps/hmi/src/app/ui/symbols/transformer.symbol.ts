import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { MimicSymbol, NodeStatus, SchemeNode, SymbolDefinition } from '@scadalab/mimic';

@Component({
    selector: 'g[hmi-transformer-symbol]',
    template: `
        <svg:circle class="shape" cx="-14" cy="0" r="26" />
        <svg:circle class="shape" cx="14" cy="0" r="26" />
        <svg:text y="50">{{ status().lines[0] }}</svg:text>
    `,
    styleUrl: './symbol.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class TransformerSymbol implements MimicSymbol {
    public readonly node = input.required<SchemeNode>();
    public readonly status = input.required<NodeStatus>();
}

export const TRANSFORMER_SYMBOL: SymbolDefinition = {
    component: TransformerSymbol,
    ports: { high: { x: -40, y: 0 }, low: { x: 40, y: 0 } },
};
