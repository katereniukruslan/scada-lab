import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'hmi-loading',
    template: `{{ message() }}`,
    host: { class: 'hmi-card' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Loading {
    public readonly message = input.required<string>();
}
