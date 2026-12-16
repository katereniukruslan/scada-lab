import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'hmi-loading',
    template: `<p>{{ message() }}</p>`,
    host: { class: 'hmi-message' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Loading {
    public readonly message = input.required<string>();
}
