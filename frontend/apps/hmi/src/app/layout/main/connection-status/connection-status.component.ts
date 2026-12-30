import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { ChannelState } from '../../../core/channels';
import { NoticeText, type Notice, type NoticeLevel } from '../../../ui';
import { MAIN_TEXTS } from '../main.texts';

const LEVELS: Record<ChannelState, NoticeLevel> = {
    connecting: 'normal',
    connected: 'normal',
    disconnected: 'critical',
};

@Component({
    selector: 'hmi-connection-status',
    imports: [NoticeText],
    templateUrl: './connection-status.template.html',
    styleUrl: './connection-status.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionStatus {
    public readonly state = input.required<ChannelState | null>();

    protected readonly notice = computed((): Notice | null => {
        const state = this.state();

        return state === null ? null : { text: MAIN_TEXTS.connection[state], level: LEVELS[state] };
    });
}
