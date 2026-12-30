import { computed, Directive, input, model, signal } from '@angular/core';

import { neighbour, type Direction } from '../../scheme/neighbour';
import type { SchemeNode } from '../../scheme/scheme';

export interface SelectableElement {
    readonly id: () => string;
    readonly element: SVGElement;
}

@Directive({
    selector: '[hmiMimicSelection]',
    host: {
        '[attr.tabindex]': 'isEmpty() ? 0 : null',
        '(click)': 'clearBeside($event)',
        '(keydown.escape)': 'clear()',
    },
})
export class MimicSelection {
    public readonly stops = input.required<readonly SchemeNode[]>();
    public readonly selected = model.required<string | null>();

    private readonly elements = new Set<SelectableElement>();
    private readonly active = signal<string | null>(null);

    protected readonly isEmpty = computed(() => this.stops().length === 0);

    public readonly tabStop = computed(() => {
        const ids = this.stops().map((node) => node.id);

        return [this.active(), this.selected()].find((id) => id !== null && ids.includes(id)) ?? ids[0];
    });

    public register(element: SelectableElement): () => void {
        this.elements.add(element);

        return () => this.elements.delete(element);
    }

    public toggle(id: string): void {
        this.active.set(id);
        this.selected.update((selected) => (selected === id ? null : id));
    }

    public move(id: string, direction: Direction): void {
        const from = this.stops().find((node) => node.id === id);
        const next = from === undefined ? undefined : neighbour(this.stops(), from, direction);

        if (next === undefined) return;
        this.active.set(next.id);
        [...this.elements].find((element) => element.id() === next.id)?.element.focus();
    }

    protected clearBeside({ target }: Event): void {
        if (!(target instanceof Node)) return;
        if (![...this.elements].some(({ element }) => element.contains(target))) this.clear();
    }

    protected clear(): void {
        if (!this.isEmpty()) this.selected.set(null);
    }
}
