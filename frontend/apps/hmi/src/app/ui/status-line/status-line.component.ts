import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { StatusText, type StatusLevel } from '../status-text/status-text.component';

export interface StatusMessage {
    readonly level: StatusLevel;
    readonly text: string;
}

/**
 * The line of a screen or a panel that says what is wrong with it. It is always there, empty when there is nothing to
 * say: a message moves nothing, and a screen reader announces it because the live region existed before (ADR-0037).
 */
@Component({
    selector: 'hmi-status-line',
    imports: [StatusText],
    template: `
        @if (message(); as current) {
            <hmi-status-text [level]="current.level" [text]="current.text" />
        }
    `,
    styleUrl: './status-line.style.css',
    host: { role: 'status' },
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StatusLine {
    public readonly message = input.required<StatusMessage | null>();
}
