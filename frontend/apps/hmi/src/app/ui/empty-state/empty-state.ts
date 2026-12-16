import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'hmi-empty-state',
    template: `<p role="status">{{ message() }}</p>`,
    host: { class: 'hmi-message' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyState {
    public readonly message = input.required<string>();
}
