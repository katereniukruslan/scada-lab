import { Component, computed, inject, input } from '@angular/core';

import { ConnectionStore } from '../../core/channels';
import { NoticeText, type Notice } from '../../ui';

@Component({
    selector: 'hmi-screen-frame',
    imports: [NoticeText],
    template: `
        <div><ng-content /></div>
        <hmi-notice-text data-testid="screen-notice" [notice]="shown()" announce />
    `,
    styleUrl: './screen-frame.style.css',
})
export class ScreenFrame {
    private readonly connection = inject(ConnectionStore);

    public readonly notice = input.required<Notice | null>();

    protected readonly shown = computed(() => (this.connection.longLostSince() === null ? this.notice() : null));
}
