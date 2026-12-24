import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { StatusText, type StatusLevel } from '../status-text/status-text.component';

export interface StatusMessage {
    readonly level: StatusLevel;
    readonly text: string;
}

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
