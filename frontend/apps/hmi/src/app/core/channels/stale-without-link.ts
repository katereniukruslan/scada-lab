import { NO_RESPONSE } from '../errors';
import { afterFailure, toStale, type Loadable } from '../loadable';
import type { Liveness } from './model/channel';

export function staleWithoutLink<TData>(data: Loadable<TData>, liveness: Liveness): Loadable<TData> {
    if (liveness === 'live') return data;
    switch (data.state) {
        case 'loading':
            return liveness === 'interrupted' ? afterFailure(data, NO_RESPONSE) : data;
        case 'result':
            return toStale(data);
        case 'error':
        case 'stale':
            return data;
    }
}
