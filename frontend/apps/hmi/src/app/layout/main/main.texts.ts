import type { ChannelState } from '../../core/channels';
import type { ScreenCategory } from '../../core/navigation';
import type { HmiTheme } from '../../core/theme';

export const MAIN_TEXTS = {
    plant: 'Wind farm',
    screenPath: 'Screen path',
    skipToContent: 'Skip to content',
    screens: 'Screens',
    /** The button offers the other theme. */
    otherTheme: {
        light: { text: 'Dark', label: 'Dark theme' },
        dark: { text: 'Light', label: 'Light theme' },
    } satisfies Record<HmiTheme, { text: string; label: string }>,
    categories: {
        Operations: 'Operations',
        Diagnostics: 'Diagnostics',
        Lab: 'Lab',
        System: 'System',
    } satisfies Record<ScreenCategory, string>,

    /** None is much longer than "Connected": the dot keeps its place and no gap opens before the clock (ADR-0037). */
    connection: {
        connecting: 'Connecting',
        connected: 'Connected',
        disconnected: 'Offline',
    } satisfies Record<ChannelState, string>,

    /** Room in the header for two lines of about this length (ADR-0037). */
    connectionLost: {
        since: 'No connection to the SCADA server since',
        consequence: 'The values on screen are not current. Reconnecting automatically.',
        tryNow: 'Try now',
    },
};
