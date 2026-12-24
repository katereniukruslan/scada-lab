import { booleanAttribute, ChangeDetectionStrategy, Component, input } from '@angular/core';

export type DeviationLevel = 'warning' | 'critical';
export type StatusLevel = 'normal' | DeviationLevel;

@Component({
    selector: 'hmi-status-text',
    template: `<span class="status" [class]="level()" [attr.role]="announce() ? 'status' : null">{{ text() }}</span>`,
    styleUrl: './status-text.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusText {
    public readonly text = input.required<string>();
    public readonly level = input.required<StatusLevel>();
    public readonly announce = input(false, { transform: booleanAttribute });
}
