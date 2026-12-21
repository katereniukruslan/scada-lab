import type { ChannelState } from '../../core/channels';
import type { ScreenCategory } from '../../core/navigation';
import type { HmiTheme } from '../../core/theme';

export const MAIN_TEXTS = {
    plant: 'Wind farm',
    screenPath: 'Screen path',
    skipToContent: 'Skip to content',
    screens: 'Screens',
    viewOptions: 'View options',
    themes: {
        light: 'Light',
        dark: 'Dark',
    } satisfies Record<HmiTheme, string>,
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
