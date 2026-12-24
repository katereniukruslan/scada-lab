import { ChangeDetectionStrategy, Component, input } from '@angular/core';

import { StatusLine, type StatusMessage } from '../status-line/status-line.component';

@Component({
    selector: 'hmi-screen-frame',
    imports: [StatusLine],
    template: `
        <div><ng-content /></div>
        <hmi-status-line [message]="status()" />
    `,
    styleUrl: './screen-frame.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreenFrame {
    public readonly status = input.required<StatusMessage | null>();
}
