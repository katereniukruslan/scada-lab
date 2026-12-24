import { NgComponentOutlet } from '@angular/common';
import {
    ChangeDetectionStrategy,
    Component,
    computed,
    ElementRef,
    input,
    model,
    signal,
    viewChildren,
} from '@angular/core';

import { linkLines } from '../../scheme/link-lines';
import { midpoint } from '../../scheme/midpoint';
import { neighbour, type Direction } from '../../scheme/neighbour';
import type { Scheme, SchemeCell, SchemePoint } from '../../scheme/scheme';
import { schemeProblems } from '../../scheme/scheme-problems';
import type { MimicStatuses, NodeStatus } from '../mimic-status';
import { portsOf, type MimicSymbols } from '../mimic-symbol';

/** Below this part of its own size a diagram scrolls instead of shrinking: its text would be too small to read. */
const SMALLEST_SCALE = 0.8;

/** The frame stands inside its cell with the same distance on every side, so it is always centred on the node. */
const FRAME_INSET = 8;

const ARROWS: ReadonlyMap<string, Direction> = new Map<string, Direction>([
    ['ArrowRight', [1, 0]],
    ['ArrowLeft', [-1, 0]],
    ['ArrowDown', [0, 1]],
    ['ArrowUp', [0, -1]],
]);

/**
 * Draws a scheme with the given symbols and statuses. It only selects: what can be done with the selected element is up
 * to the screen (ADR-0036).
 *
 * Design: dependency inversion — the diagram knows neither its symbols nor its data; both come in as inputs.
 */
@Component({
    selector: 'hmi-mimic',
    imports: [NgComponentOutlet],
    templateUrl: './mimic.template.html',
    styleUrl: './mimic.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Mimic {
    /** A constant or a loaded document. Throws while rendering when it is not valid, with every problem named. */
    public readonly scheme = input.required<Scheme>();
    public readonly symbols = input.required<MimicSymbols>();
    public readonly statuses = input.required<MimicStatuses>();
    /** The accessible name of the whole diagram. */
    public readonly label = input.required<string>();
    /** The nodes a person may select, by id; none by default. Up to the screen, not the scheme: two screens share one. */
    public readonly selectable = input<ReadonlySet<string>>(new Set());
    public readonly selected = model<string | null>(null);

    private readonly elements = viewChildren<ElementRef<SVGGElement>>('element');
    /** The node the arrow keys were moved to last. */
    private readonly active = signal<string | null>(null);

    private readonly stops = computed(() => this.scheme().nodes.filter((node) => this.selectable().has(node.id)));

    /** One Tab stop for the whole diagram, the arrow keys go on from it (WAI-ARIA, roving tabindex). */
    protected readonly tabStop = computed(() => {
        const ids = this.stops().map((node) => node.id);

        return [this.active(), this.selected()].find((id) => id !== null && ids.includes(id)) ?? ids[0];
    });

    protected readonly minWidth = computed(() => this.scheme().size.width * SMALLEST_SCALE);

    /** Depends on the scheme only, so live values do not compute it again. */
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

    /** Selects a node; a second time takes the selection back, as for any pressed button. */
    protected toggle(id: string): void {
        if (!this.selectable().has(id)) return;
        this.active.set(id);
        this.selected.update((selected) => (selected === id ? null : id));
    }

    /** A click beside the selectable nodes, like one on the backdrop of a dialog; Escape does the same. */
    protected clearBeside({ target }: Event): void {
        if (target instanceof Element && target.closest('.selectable') === null) this.selected.set(null);
    }

    protected onKey(event: KeyboardEvent, id: string): void {
        const direction = ARROWS.get(event.key);

        if (direction !== undefined) this.move(id, direction);
        else if (event.key === 'Enter' || event.key === ' ') this.toggle(id);
        else if (event.key === 'Escape') this.selected.set(null);
        else return;
        // The arrows and Space would scroll the page too.
        event.preventDefault();
    }

    private move(id: string, direction: Direction): void {
        const from = this.stops().find((node) => node.id === id);
        const next = from === undefined ? undefined : neighbour(this.stops(), from, direction);

        if (next === undefined) return;
        this.active.set(next.id);
        this.elements()
            .find(({ nativeElement }) => nativeElement.dataset['node'] === next.id)
            ?.nativeElement.focus();
    }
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
