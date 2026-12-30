import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { ChannelState } from '../../../core/channels';
import { MessageText, type Message, type MessageLevel } from '../../../ui';
import { MAIN_TEXTS } from '../main.texts';

const LEVELS: Record<ChannelState, MessageLevel> = {
    connecting: 'normal',
    connected: 'normal',
    disconnected: 'critical',
};

@Component({
    selector: 'hmi-connection-status',
    imports: [MessageText],
    templateUrl: './connection-status.template.html',
    styleUrl: './connection-status.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionStatus {
    public readonly state = input.required<ChannelState | null>();

    protected readonly message = computed((): Message | null => {
        const state = this.state();

        return state === null ? null : { text: MAIN_TEXTS.connection[state], level: LEVELS[state] };
    });
}
