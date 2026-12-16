import type { ChannelState } from '../../core/channels';
import type { ScreenCategory } from '../../core/navigation';

export const MAIN_TEXTS = {
    plant: 'Wind farm',
    screenPath: 'Screen path',
    categories: {
        Operations: 'Operations',
        Diagnostics: 'Diagnostics',
        Lab: 'Lab',
        System: 'System',
    } satisfies Record<ScreenCategory, string>,

    connection: {
        connecting: 'Connecting…',
        connected: 'Connected',
        reconnecting: 'Reconnecting…',
        disconnected: 'No connection',
    } satisfies Record<ChannelState, string>,
};
