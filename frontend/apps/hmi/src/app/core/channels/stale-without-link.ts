import { NO_RESPONSE } from '../errors';
import { afterFailure, toStale, type Loadable } from '../loadable';
import type { ChannelState } from './model/channel-state';

export function staleWithoutLink<TData>(data: Loadable<TData>, link: ChannelState): Loadable<TData> {
    if (link === 'connected') return data;
    switch (data.state) {
        case 'loading':
            return link === 'disconnected' ? afterFailure(data, NO_RESPONSE) : data;
        case 'result':
            return toStale(data);
        case 'error':
        case 'stale':
            return data;
    }
}
