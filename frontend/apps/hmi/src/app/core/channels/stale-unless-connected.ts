import { NO_RESPONSE } from '../errors';
import { Loadable } from '../loadable';
import type { ChannelState } from './model/channel-state';

export function staleUnlessConnected<TData>(data: Loadable<TData>, channel: ChannelState): Loadable<TData> {
    if (channel === 'connected') return data;
    switch (data.state) {
        case 'loading':
            return channel === 'disconnected' ? Loadable.afterFailure(data, NO_RESPONSE) : data;
        case 'result':
            return Loadable.toStale(data);
        case 'error':
        case 'stale':
            return data;
    }
}
