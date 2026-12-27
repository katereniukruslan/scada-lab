import { NO_RESPONSE } from '../errors';
import { afterFailure, outdated, type Loadable } from '../loadable';
import type { Liveness } from './model/channel';

/** What was received, seen over the link it came through: without a live link a value is only the last one. */
export function overLink<TData>(data: Loadable<TData>, liveness: Liveness): Loadable<TData> {
    if (liveness === 'live') return data;
    switch (data.state) {
        case 'loading':
            return liveness === 'interrupted' ? afterFailure(data, NO_RESPONSE) : data;
        case 'result':
            return outdated(data);
        case 'error':
        case 'stale':
            return data;
    }
}
