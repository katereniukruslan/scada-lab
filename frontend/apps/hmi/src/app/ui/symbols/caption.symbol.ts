import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import type { MimicSymbol, NodeStatus, SchemeNode, SymbolDefinition } from '@scadalab/mimic';

/** A text on the diagram: nothing is connected to it. */
@Component({
    selector: 'g[hmi-caption-symbol]',
    template: ` <svg:text>{{ status().lines[0] }}</svg:text> `,
    styleUrl: './symbol.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
class CaptionSymbol implements MimicSymbol {
    public readonly node = input.required<SchemeNode>();
    public readonly status = input.required<NodeStatus>();
}

export const CAPTION_SYMBOL: SymbolDefinition = {
    component: CaptionSymbol,
    ports: {},
};
