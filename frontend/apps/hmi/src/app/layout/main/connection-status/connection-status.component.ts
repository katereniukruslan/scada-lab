import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

import type { ChannelState } from '../../../core/channels';
import { StatusText, type StatusLevel } from '../../../ui';
import { MAIN_TEXTS } from '../main.texts';

const LEVELS: Record<ChannelState, StatusLevel> = {
    connecting: 'normal',
    connected: 'normal',
    reconnecting: 'warning',
    disconnected: 'critical',
};

@Component({
    selector: 'hmi-connection-status',
    imports: [StatusText],
    templateUrl: './connection-status.template.html',
    styleUrl: './connection-status.style.css',
    changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConnectionStatus {
    public readonly state = input.required<ChannelState | null>();

    protected readonly shown = computed(() => {
        const state = this.state();

        return state === null ? null : { text: MAIN_TEXTS.connection[state], level: LEVELS[state] };
    });
}
