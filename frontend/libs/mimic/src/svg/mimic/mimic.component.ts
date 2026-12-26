import { NgComponentOutlet } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, model } from '@angular/core';

import { linkLines } from '../../scheme/link-lines';
import { midpoint } from '../../scheme/midpoint';
import type { Scheme, SchemeCell, SchemePoint } from '../../scheme/scheme';
import { schemeProblems } from '../../scheme/scheme-problems';
import type { MimicStatuses, NodeStatus } from '../mimic-status';
import { portsOf, type MimicSymbols } from '../mimic-symbol';
import { MimicNode } from './mimic-node.directive';
import { MimicSelection } from './mimic-selection.directive';

const FRAME_INSET = 8;
const SMALLEST_SCALE = 0.8;

@Component({
    selector: 'hmi-mimic',
    imports: [NgComponentOutlet, MimicNode, MimicSelection],
    templateUrl: './mimic.template.html',
    styleUrl: './mimic.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Mimic {
    public readonly scheme = input.required<Scheme>();
    public readonly symbols = input.required<MimicSymbols>();
    public readonly statuses = input.required<MimicStatuses>();

    public readonly label = input.required<string>();

    /** The nodes a person may select, by id; none by default. Up to the screen, not the scheme: two screens share one. */
    public readonly selectable = input<ReadonlySet<string>>(new Set());
    public readonly selected = model<string | null>(null);

    protected readonly stops = computed(() => this.scheme().nodes.filter((node) => this.selectable().has(node.id)));

    /** The screen may select what is not drawn here: then the diagram does not step back. */
    protected readonly isDimmed = computed(() => this.stops().some((node) => node.id === this.selected()));

    protected readonly minWidth = computed(() => this.scheme().size.width * SMALLEST_SCALE);

    private readonly lines = computed(() => {
        const ports = portsOf(this.symbols());
        const problems = schemeProblems(this.scheme(), ports);

        if (problems.length > 0) throw new Error(`The scheme is not valid:\n${problems.join('\n')}`);

        return [...linkLines(this.scheme(), ports)].map(([id, points]) => {
            const middle = midpoint(points);

            return {
                id,
                points: points.map(({ x, y }) => `${String(x)},${String(y)}`).join(' '),
                middle: translate(middle),
                along: middle.along,
            };
        });
    });

    protected readonly links = computed(() => {
        const statuses = this.statuses().links;

        return this.lines().map((line) => ({ ...line, status: statuses?.get(line.id) }));
    });

    protected readonly nodes = computed(() => {
        const symbols = this.symbols();
        const statuses = this.statuses().nodes;
        const { nodes, cells = {} } = this.scheme();

        return nodes.flatMap((node) => {
            const component = symbols[node.kind]?.component;
            const cell = cells[node.kind];
            const selectable = this.selectable().has(node.id);

            if (selectable && cell === undefined) {
                throw new Error(`Node "${node.id}" is selectable, but the scheme has no cell for "${node.kind}"`);
            }
            const status = statuses.get(node.id) ?? unknownStatus(node.id);

            return component === undefined
                ? []
                : [
                      {
                          id: node.id,
                          place: translate(node),
                          component,
                          frame: cell && frameOf(cell),
                          selectable,
                          label: status.label,
                          inputs: cell === undefined ? { node, status } : { node, status, cell },
                      },
                  ];
        });
    });
}

function frameOf({ width, height }: SchemeCell) {
    return {
        x: FRAME_INSET - width / 2,
        y: FRAME_INSET - height / 2,
        width: width - 2 * FRAME_INSET,
        height: height - 2 * FRAME_INSET,
    };
}

function translate({ x, y }: SchemePoint): string {
    return `translate(${String(x)} ${String(y)})`;
}

function unknownStatus(id: string): NodeStatus {
    return { condition: 'unknown', lines: [], level: null, label: `${id}, state unknown` };
}
