import type { ChannelState } from '../../core/channels';
import type { ScreenCategory } from '../../core/navigation';
import type { HmiTheme } from '../../core/theme';
import type { AlarmPriority } from '../../domain/alarms';

export const MAIN_TEXTS = {
    screenPath: 'Screen path',
    skipToContent: 'Skip to content',
    screens: 'Screens',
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

    connection: {
        connecting: 'Connecting',
        connected: 'Connected',
        disconnected: 'Offline',
    } satisfies Record<ChannelState, string>,

    login: {
        loading: 'Checking session…',
        unavailable: 'Session unavailable',
        signedOut: 'Not logged in',
        lastUser: (name: string): string => `Last known user: ${name}`,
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

    connectionLost: {
        since: 'No connection to the SCADA server since',
        consequence: 'The values on screen are not current. Reconnecting automatically.',
        tryNow: 'Try now',
    },
};
