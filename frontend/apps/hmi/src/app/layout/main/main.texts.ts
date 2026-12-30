import type { ChannelState } from '../../core/channels';
import type { ScreenCategory } from '../../core/navigation';
import type { HmiTheme } from '../../core/theme';
import type { AlarmPriority } from '../../domain/alarms';

export const MAIN_TEXTS = {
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

    login: {
        missing: { loading: '…', error: '–', result: 'Not logged in', stale: 'Not logged in' },
        button: (label: string): string => `User: ${label}`,
        title: 'Log in',
        present: (name: string): string => `${name} is logged in. The next user logs in over them.`,
        logOut: 'Log out',
        cancel: 'Cancel',
    },

    alarms: {
        missing: { loading: '…', error: '–' },
        unknown: 'Alarms: not known.',
        stale: 'Not live.',
        summary: (counts: readonly { priority: AlarmPriority; count: number }[], unacknowledged: number): string => {
            const present = counts.filter(({ count }) => count > 0);

            if (present.length === 0) return 'No alarms.';
            const list = present.map(({ priority, count }) => `${String(count)} ${priority.toLowerCase()}`).join(', ');

            return `Alarms: ${list}. Not acknowledged: ${String(unacknowledged)}.`;
        },
    },

    /** Room in the header for two lines of about this length (ADR-0037). */
    connectionLost: {
        since: 'No connection to the SCADA server since',
        consequence: 'The values on screen are not current. Reconnecting automatically.',
        tryNow: 'Try now',
    },
};
