import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';

import { ConnectionStore } from '../../core/channels';
import { MessageText, type Message } from '../../ui';

@Component({
    selector: 'hmi-screen-frame',
    imports: [MessageText],
    template: `
        <div><ng-content /></div>
        <hmi-message-text [message]="shown()" announce />
    `,
    styleUrl: './screen-frame.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ScreenFrame {
    private readonly connection = inject(ConnectionStore);

    public readonly message = input.required<Message | null>();

    protected readonly shown = computed(() => (this.connection.longLostSince() === null ? this.message() : null));
}
