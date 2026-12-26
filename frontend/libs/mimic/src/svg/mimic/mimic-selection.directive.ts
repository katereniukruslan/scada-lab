import { computed, Directive, input, model, signal } from '@angular/core';

import { neighbour, type Direction } from '../../scheme/neighbour';
import type { SchemeNode } from '../../scheme/scheme';

/** What the selection needs from a drawn node: who it is and where the focus goes. */
export interface SelectableElement {
    readonly id: () => string;
    readonly element: SVGElement;
}

/**
 * Mouse and keyboard of a diagram: which node they select and where the focus is. It draws nothing (ADR-0036).
 *
 * Design: data goes down — it gets the nodes and the selection from the template, and the component never reads it.
 */
@Directive({
    selector: '[hmiMimicSelection]',
    host: {
        // Without a node to stop at, the diagram itself takes the focus, so the keyboard can still scroll it.
        '[attr.tabindex]': 'isEmpty() ? 0 : null',
        '(click)': 'clearBeside($event)',
        '(keydown.escape)': 'clear()',
    },
})
export class MimicSelection {
    /** The nodes a person may select. */
    public readonly stops = input.required<readonly SchemeNode[]>();
    public readonly selected = model.required<string | null>();

    private readonly elements = new Set<SelectableElement>();
    /** The node the arrow keys were moved to last. */
    private readonly active = signal<string | null>(null);

    protected readonly isEmpty = computed(() => this.stops().length === 0);

    /** One Tab stop for the whole diagram, the arrow keys go on from it (WAI-ARIA, roving tabindex). */
    public readonly tabStop = computed(() => {
        const ids = this.stops().map((node) => node.id);

        return [this.active(), this.selected()].find((id) => id !== null && ids.includes(id)) ?? ids[0];
    });

    /** Makes a drawn node reachable for the arrow keys. Returns the way to take it back. */
    public register(element: SelectableElement): () => void {
        this.elements.add(element);

        return () => this.elements.delete(element);
    }

    /** Selects a node; a second time takes the selection back, as for any pressed button. */
    public toggle(id: string): void {
        this.active.set(id);
        this.selected.update((selected) => (selected === id ? null : id));
    }

    /** Moves the focus, not the selection, to the nearest selectable node in this direction. */
    public move(id: string, direction: Direction): void {
        const from = this.stops().find((node) => node.id === id);
        const next = from === undefined ? undefined : neighbour(this.stops(), from, direction);

        if (next === undefined) return;
        this.active.set(next.id);
        [...this.elements].find((element) => element.id() === next.id)?.element.focus();
    }

    /** A click beside the selectable nodes, like one on the backdrop of a dialog; Escape does the same. */
    protected clearBeside({ target }: Event): void {
        if (!(target instanceof Node)) return;
        if (![...this.elements].some(({ element }) => element.contains(target))) this.clear();
    }

    /** A diagram that cannot select does not take a selection back either: it belongs to the screen. */
    protected clear(): void {
        if (!this.isEmpty()) this.selected.set(null);
    }
}
