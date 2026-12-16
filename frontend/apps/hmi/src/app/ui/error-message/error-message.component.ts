import { ChangeDetectionStrategy, Component, input } from '@angular/core';

@Component({
    selector: 'hmi-error-message',
    template: `<p role="status">{{ message() }}</p>`,
    host: { class: 'hmi-message' },
    styleUrl: './error-message.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ErrorMessage {
    public readonly message = input.required<string>();
}
