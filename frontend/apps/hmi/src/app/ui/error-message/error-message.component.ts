import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'hmi-error-message',
    template: `{{ message() }}`,
    host: { class: 'hmi-card', role: 'status' },
    styleUrl: './error-message.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorMessage {
    public readonly message = input.required<string>();
}
