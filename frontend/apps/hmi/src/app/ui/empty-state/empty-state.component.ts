import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'hmi-empty-state',
    template: `{{ message() }}`,
    host: { class: 'hmi-card', role: 'status' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EmptyState {
    public readonly message = input.required<string>();
}
