import { DestroyRef, Directive, ElementRef, inject, input } from '@angular/core';

import type { Direction } from '../../scheme/neighbour';
import { MimicSelection } from './mimic-selection.directive';

const ARROWS: ReadonlyMap<string, Direction> = new Map<string, Direction>([
    ['ArrowRight', [1, 0]],
    ['ArrowLeft', [-1, 0]],
    ['ArrowDown', [0, 1]],
    ['ArrowUp', [0, -1]],
]);

@Directive({
    selector: '[hmiMimicNode]',
    host: {
        role: 'button',
        '[attr.aria-pressed]': 'selection.selected() === id()',
        '[attr.tabindex]': 'selection.tabStop() === id() ? 0 : -1',
        '(click)': 'selection.toggle(id())',
        '(keydown)': 'onKey($event)',
    },
})
export class MimicNode {
    public readonly id = input.required<string>({ alias: 'hmiMimicNode' });

    protected readonly selection = inject(MimicSelection);

    public constructor() {
        const { nativeElement } = inject<ElementRef<SVGGElement>>(ElementRef);

        inject(DestroyRef).onDestroy(this.selection.register({ id: this.id, element: nativeElement }));
    }

    protected onKey(event: KeyboardEvent): void {
        if (event.altKey || event.ctrlKey || event.metaKey) return;
        const direction = ARROWS.get(event.key);

        if (direction !== undefined) this.selection.move(this.id(), direction);
        else if (event.key === 'Enter' || event.key === ' ') {
            if (!event.repeat) this.selection.toggle(this.id());
        } else return;
        event.preventDefault();
    }
}
