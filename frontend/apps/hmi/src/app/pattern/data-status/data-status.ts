import type { Loadable } from '../../core/loadable';
import type { StatusMessage } from '../../ui';

const STALE = 'Not live. Showing the last received values.';

/** What the status line says about data from the server; nothing when they are there. */
export function dataStatus(data: Loadable<unknown>, loading: string): StatusMessage | null {
    switch (data.state) {
        case 'loading':
            return { level: 'normal', text: loading };
        case 'error':
            return { level: 'critical', text: data.error };
        case 'stale':
            return data.error === null ? { level: 'warning', text: STALE } : { level: 'critical', text: data.error };
        case 'result':
            return null;
    }
}
