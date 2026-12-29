import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

export type PriorityLevel = 'High' | 'Medium' | 'Low';

const SHAPES: Record<PriorityLevel, string> = {
    High: 'M1.5 1.5h9v9h-9z',
    Medium: 'M6 1.2 11 10.5H1z',
    Low: 'M6 1 11 6 6 11 1 6z',
};

@Component({
    selector: 'hmi-priority-mark',
    template: `
        <svg viewBox="0 0 12 12" aria-hidden="true">
            <path [attr.d]="shapes[level()]" [attr.data-level]="level()" [class.filled]="filled()" />
        </svg>
    `,
    styleUrl: './priority-mark.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PriorityMark {
    public readonly level = input.required<PriorityLevel>();
    public readonly filled = input(false, { transform: booleanAttribute });

    protected readonly shapes = SHAPES;
}
